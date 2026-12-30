import { College } from '@/modules/colleges/entities/college.entity';
import { BadRequestException, Body, ConflictException, ForbiddenException, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsIn, IsUUID, Length, Matches } from 'class-validator';
import { DataSource, IsNull } from 'typeorm';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { SectionStaffPermission } from '@/modules/section-staffs/entities/section-staff-permission.entity';
import { SectionStaffStatus } from '@/modules/section-staffs/enum/section-staff-status.enum';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from './enums/user-role.enum';
import { UserStatus } from './enums/user-status.enum';
import { User } from './entities/user.entity';
import { SectionVerification } from './entities/section-verification.entity';

class VerificationRequest {
  @ApiProperty()
  @Length(1, 150)
  @Matches(/\S/)
  title!: string;

  @ApiProperty({ enum: ['student', 'college'] })
  @IsIn(['student', 'college'])
  type!: 'student' | 'college';

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  recipientIds!: string[];
}

@ApiTags('Section verification')
@ApiBearerAuth()
@Controller('section-verifications')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SectionVerificationController {
  constructor(private readonly database: DataSource) {}

  private activeRecipients(ids?: string[], manager = this.database.manager) {
    const query = manager.getRepository(User).createQueryBuilder('account')
      .leftJoin('account.Staff', 'staff')
      .leftJoin(College, 'college', 'college.userId = account.id AND college.deletedAt IS NULL')
      .select('account.id', 'id')
      .addSelect('CASE WHEN account.role = :section THEN staff.staffName ELSE college.collegeName END', 'name')
      .addSelect('account.email', 'email')
      .addSelect('account.role', 'role')
      .distinct(true)
      .where('account.status = :active AND account.deletedAt IS NULL', { active: UserStatus.ACTIVE })
      .andWhere('((account.role = :section AND staff.status = :active AND staff.deletedAt IS NULL) OR (account.role = :college AND college.isActive = true))',
        { section: UserRole.SECTION, college: UserRole.COLLEGE });
    if (ids) query.andWhereInIds(ids);
    return query.orderBy('name').getRawMany<{ id: string; name: string; email: string; role: UserRole }>();
  }

  @Get('recipients')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List active section staff and college accounts' })
  recipients() {
    return this.activeRecipients();
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign verification requests to selected accounts' })
  async send(@Body() request: VerificationRequest, @CurrentUser('id') requestedBy: string) {
    const recipients = await this.activeRecipients(request.recipientIds);
    if (recipients.length !== request.recipientIds.length)
      throw new BadRequestException('Refresh the recipient list. An account is unavailable.');
    const requests = recipients.map(recipient => ({
      title: request.title.trim(), type: request.type, requestedBy,
      recipientId: recipient.id, recipientName: recipient.name,
    }));
    await this.database.getRepository(SectionVerification).insert(requests);
    return { sent: requests.length };
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.COLLEGE)
  @ApiOperation({ summary: 'List assigned requests or all requests for administrators' })
  list(@CurrentUser('id') recipientId: string, @CurrentUser('role') role: UserRole) {
    return this.database.getRepository(SectionVerification).find({
      where: role === UserRole.ADMIN ? {} : { recipientId },
      order: { createdAt: 'DESC', id: 'ASC' },
    });
  }

  @Patch(':id/approve')
  @Roles(UserRole.SECTION, UserRole.COLLEGE)
  @ApiOperation({
    summary: 'Approve a pending request assigned to the signed-in account',
    description: 'Section staff need applications.view for student data or colleges.view for college data.',
  })
  async approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') recipientId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    if (!recipientId || (role !== UserRole.SECTION && role !== UserRole.COLLEGE))
      throw new ForbiddenException('An assigned recipient is required');

    return this.database.transaction(async manager => {
      const pending = { id, recipientId, approvedAt: IsNull() };
      const request = await manager.findOne(SectionVerification, {
        where: pending,
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new ConflictException('No pending request assigned to you');

      if (role === UserRole.SECTION) {
        // Permission and status changes take a write lock on this staff row.
        const staff = await manager.findOne(SectionStaff, {
          where: {
            user: { id: recipientId, role, status: UserStatus.ACTIVE, deletedAt: IsNull() },
            status: SectionStaffStatus.ACTIVE, deletedAt: IsNull(),
          },
          lock: { mode: 'pessimistic_read' },
        });
        if (!staff) throw new ForbiddenException('Staff account is inactive');
        if (request.type !== 'student' && request.type !== 'college')
          throw new ForbiddenException('Unknown verification type');
        const module = request.type === 'student' ? PermissionModule.APPLICATIONS : PermissionModule.COLLEGES;
        const grants = await manager.find(SectionStaffPermission, {
          where: { staffId: staff.id, module, action: PermissionAction.VIEW, isGranted: true },
        });
        if (!grants.some(grant => grant.isValid()))
          throw new ForbiddenException('You need permission to view this data before approving it');
      } else if (!(await this.activeRecipients([recipientId], manager)).length) {
        throw new ConflictException('Recipient account is inactive');
      }

      const result = await manager.update(SectionVerification, pending, { approvedAt: new Date() });
      if (!result.affected) throw new ConflictException('No pending request assigned to you');
      return { approved: true };
    });
  }
}
