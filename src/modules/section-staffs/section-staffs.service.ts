import { UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { DataSource, IsNull, QueryResult, Repository } from 'typeorm';
import { SectionStaffPermission } from '@/modules/section-staffs/entities/section-staff-permission.entity';
import { LoginHistory } from '@/modules/section-staffs/entities/login-history.entity';
import { ActivityLog } from '@/modules/section-staffs/entities/activity-log.entity';
import { CreateSectionStaffDto } from '@/modules/section-staffs/dto/create-section-staff.dto';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { SectionStaffStatus } from '@/modules/section-staffs/enum/section-staff-status.enum';
import { MailServices } from '@/modules/mail/mail.service';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { ActivityType } from '@/modules/section-staffs/enum/activity-type.enum';
import { ActivityStatus } from '@/modules/section-staffs/enum/activity-status.enum';
import { UpdateSectionStaffDto } from '@/modules/section-staffs/dto/update-section-staff.dto';
import { GrantPermissionsDto } from '@/modules/section-staffs/dto/grand-permission.dto';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { LoginMethod } from '@/modules/section-staffs/enum/login-method.enum';
import { LoginStatus } from '@/modules/section-staffs/enum/login-status.enum';
import { User } from '@/modules/users/entities/user.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';

@Injectable()
export class SectionStaffServices {
  private readonly logger = new Logger(SectionStaffServices.name);

  constructor(
    @InjectRepository(SectionStaff)
    private readonly staffRepository: Repository<SectionStaff>,
    @InjectRepository(SectionStaffPermission)
    private readonly permissionRepository: Repository<SectionStaffPermission>,
    @InjectRepository(LoginHistory)
    private readonly loginHistoryRepository: Repository<LoginHistory>,
    @InjectRepository(ActivityLog)
    private readonly activityLogRepository: Repository<ActivityLog>,
    private readonly mailService: MailServices,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    createDto: CreateSectionStaffDto,
    adminId?: string,
  ): Promise<SectionStaff> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      // const existing = await queryRunner.manager.exists(SectionStaff, {
      //   where: { email: createDto.email },
      // });
      const email = createDto.email.toLowerCase().trim();
      const [existingStaff, existingUser] = await Promise.all([
        queryRunner.manager.exists(SectionStaff, {
          where: { email },
        }),
        queryRunner.manager.exists(User, {
          where: { email },
        }),
      ]);

      // console.log(existing);

      // if (existing) {
      //   throw new ConflictException('Email already exist');
      // }

      if (existingStaff) {
        throw new ConflictException('Section staff email already exists.');
      }

      if (existingUser) {
        throw new ConflictException('User with this email already exists.');
      }
      const password = await this.generateTemporaryPassword();
      // const saltOrRounds = 10;
      // const hashedPassword = await bcrypt.hash(temporaryPassword, saltOrRounds);

      // const activationToken = crypto.randomBytes(30).toString('hex');
      // const hashedToken = crypto
      //   .createHash('sha256')
      //   .update(activationToken)
      //   .digest('hex');
      // const activationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const user = await queryRunner.manager.create(User, {
        name: createDto.staffName,
        email: createDto.email,
        // sectionName: createDto.sectionName,
        password,
        role: UserRole.SECTION,
        status: UserStatus.ACTIVE,
      });

      const savedUser = await queryRunner.manager.save(user);
      const sectionStaff = await queryRunner.manager.create(SectionStaff, {
        ...createDto,
        // activationToken: hashedToken,
        // activationTokenExpires: activationExpires,
        // mustChangePassword: true,
        user,
        createdBy: adminId,
        status: SectionStaffStatus.PENDING_ACTIVATION,
        notificationPreferences: {
          email: true,
          sms: false,
          push: true,
          loginAlerts: true,
          systemAlerts: true,
        },
      });

      const savedStaff = await queryRunner.manager.save(sectionStaff);

      this.logger.log(`Section staff created: ${savedStaff.email}`);

      await queryRunner.commitTransaction();
      void this.mailService.sendActivationEmail(
        savedUser.email,
        savedUser.name,
        password,
        // activationToken,
        sectionStaff.sectionName,
      );

      await this.logActivity({
        staffId: adminId,
        staffName: 'Admin',
        staffEmail: 'admin@system',
        module: PermissionModule.USER_MANAGEMENT,
        activityType: ActivityType.CREATE,
        status: ActivityStatus.SUCCESS,
        description: `create section staff: ${savedStaff.staffName}`,
        entityType: 'SectionStaff',
        entityId: savedStaff.id,
        newValues: { email: savedStaff.email, section: savedStaff.sectionName },
      });

      return savedStaff;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error creating staff: ${error.message}`);
      }
      throw new BadRequestException('Failed to create section staff');
    } finally {
      await queryRunner.release();
    }
  }

  // ==================== GRANT PERMISSIONS ====================

  async grantPermission(
    staffId: string,
    grantDto: GrantPermissionsDto,
    adminId?: string,
  ): Promise<SectionStaffPermission[]> {
    try {
      const staff = await this.findOne(staffId);

      // Remove existing permission if replacing
      if (grantDto.replaceExisting) {
        await this.permissionRepository.delete({ staffId });
      }

      const permissions: SectionStaffPermission[] = [];
      for (const perm of grantDto.permissions) {
        for (const action of perm.actions) {
          const permission = this.permissionRepository.create({
            staffId,
            module: perm.module,
            action,
            constraints: perm.constraints,
            expiresAt: perm.expiresAt,
            grantedBy: adminId,
            description: perm.description,
          });
          const saved = await this.permissionRepository.save(permission);
          permissions.push(saved);
        }
      }

      this.logger.log(
        `Granted ${permissions.length} permissions to staff: ${staffId}`,
      );
      await this.logActivity({
        staffId: adminId,
        staffName: 'Admin',
        staffEmail: 'admin@system',
        module: PermissionModule.USER_MANAGEMENT,
        activityType: ActivityType.PERMISSION_CHANGE,
        status: ActivityStatus.SUCCESS,
        description: `Granted permission to ${staff.staffName}`,
        entityType: 'SectionStaff',
        entityId: staffId,
        newValues: { permissionCount: permissions.length },
      });
      return permissions;
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error granting permission: ${error.message}`);
      }
      throw new BadRequestException('Failed to grand permissions');
    }
  }

  // ==================== CHECK PERMISSION ====================

  async requireActiveStaff(userId: string) {
    if (!userId) throw new UnauthorizedException();
    const staff = await this.staffRepository.findOne({
      where: {
        user: { id: userId },
        deletedAt: IsNull(),
        status: SectionStaffStatus.ACTIVE,
      },
    });
    if (!staff) throw new UnauthorizedException('Staff account is not active');
    return staff;
  }

  async hasPermission(
    staffId: string,
    module: PermissionModule,
    action: PermissionAction,
  ): Promise<boolean> {
    const staff = await this.findOne(staffId);
    if (staff.status !== SectionStaffStatus.ACTIVE) {
      return false;
    }

    const permissions = await this.permissionRepository.find({
      where: { staffId, module, action, isGranted: true },
    });

    return permissions.some((permission) => permission.isValid());
  }
  async getStaffPermissions(
    staffId: string,
  ): Promise<SectionStaffPermission[]> {
    return await this.permissionRepository.find({
      where: { staffId, isGranted: true },
    });
  }
  // ==================== LOGIN TRACKING ====================
  async recordLogin(
    staffId: string,
    loginDate: {
      status: LoginStatus;
      method: LoginMethod;
      ipAddress?: string;
      userAgent?: string;
      failureReason?: string;
    },
  ): Promise<LoginHistory> {
    const loginHistory = this.loginHistoryRepository.create({
      staffId,
      ...loginDate,
      loginAt: new Date(),
    });

    return await this.loginHistoryRepository.save(loginHistory);
  }

  async getLoginHistory(
    staffId: string,
    limit: number = 50,
  ): Promise<LoginHistory[]> {
    return await this.loginHistoryRepository.find({
      where: { staffId },
      order: { loginAt: 'DESC' },
      take: limit,
    });
  }

  async getSuspiciousLogins(): Promise<LoginHistory[]> {
    return await this.loginHistoryRepository.find({
      where: { isSuspicious: true },
      order: { loginAt: 'DESC' },
      take: 100,
    });
  }
  // ==================== ACTIVITY LOGGING ====================

  async loginActivity(
    activityData: Partial<ActivityLog>,
  ): Promise<ActivityLog> {
    const activity = await this.activityLogRepository.create({
      ...activityData,
      performedAt: new Date(),
    });

    return await this.activityLogRepository.save(activity);
  }
  async getActivityLogs(
    filters: {
      staffId?: string;
      module?: PermissionModule;
      activityType: ActivityType;
      fromDate?: Date;
      toDate?: Date;
    },
    limit: number = 100,
  ): Promise<ActivityLog[]> {
    const query = await this.activityLogRepository.createQueryBuilder('log');

    if (filters.staffId) {
      query.andWhere('log.staffId = :staffId', { staffId: filters.staffId });
    }

    if (filters.module) {
      query.andWhere('log.module = :module', { module: filters.module });
    }

    if (filters.activityType) {
      query.andWhere('log.activityType = :activityType', {
        activityType: filters.activityType,
      });
    }

    if (filters.fromDate) {
      query.andWhere('log.fromDate >= :fromDate', {
        fromDate: filters.fromDate,
      });
    }

    if (filters.toDate) {
      query.andWhere('log.toDate <= :toDate', { toDate: filters.toDate });
    }

    query.orderBy('log.performedAt', 'DESC').take(limit);

    return await query.getMany();
  }

  // ==================== CRUD OPERATIONS ====================
  async findAll(filters?: any): Promise<SectionStaff[]> {
    const query = this.staffRepository.createQueryBuilder('staff');
    query
      .leftJoinAndSelect('staff.permissions', 'permissions')
      .where('staff.deletedAt IS NULL');

    if (filters?.sectionName) {
      query.andWhere('staff.sectionName = :sectionName', {
        sectionName: filters.sectionName,
      });
    }
    if (filters?.status) {
      query.andWhere('staff.status = :status', { status: filters.status });
    }

    return await query.getMany();
  }

  async findOne(id: string): Promise<SectionStaff> {
    const staff = await this.staffRepository.findOne({
      where: { id, deletedAt: IsNull() },
      relations: ['permissions'],
    });
    if (!staff) {
      throw new NotFoundException('Section staff not found');
    }

    return staff;
  }

  async findByEmail(email: string): Promise<SectionStaff> {
    const staff = await this.staffRepository.findOne({
      where: { email, deletedAt: IsNull() },
      relations: ['permissions'],
    });
    if (!staff) {
      throw new NotFoundException('Section staff not found');
    }
    return staff;
  }

  async update(
    id: string,
    updateDto: UpdateSectionStaffDto,
    adminId?: string,
  ): Promise<SectionStaff> {
    const staff = await this.findOne(id);
    Object.assign(staff, {
      ...updateDto,
      updatedBy: adminId,
      updatedAt: new Date(),
    });

    const updated = await this.staffRepository.save(staff);
    this.logger.log(`Section staff updated: ${id}`);
    return updated;
  }

  async updateStatus(
    id: string,
    status: SectionStaffStatus,
    adminId?: string,
  ): Promise<SectionStaff> {
    const staff = await this.findOne(id);
    staff.status = status;
    staff.updatedBy = adminId || '';

    const updated = await this.staffRepository.save(staff);

    this.logger.log(`Staff status updated: ${id} -> ${status}`);

    return updated;
  }

  // async changePassword(
  //   staffId: string,
  //   currentPassword: string,
  //   newPassword: string,
  // ): Promise<void> {
  //   const staff = await this.findOne(staffId);

  //   const isValid = await staff.validatePassword(currentPassword);
  //   if (!isValid) {
  //     throw new BadRequestException('Current password is incorrect');
  //   }

  //   staff.password = await bcrypt.hash(newPassword, 10);
  //   staff.lastPasswordChange = new Date();
  //   staff.mustChangePassword = false;

  //   await this.staffRepository.save(staff);
  //   this.logger.log(`Password changed for staff: ${staffId}`);
  // }

  // async resetPassword(staffId: string, adminId: string): Promise<string> {
  //   const staff = await this.findOne(staffId);

  //   const tempPassword = this.generateTemporaryPassword();
  //   staff.password = await bcrypt.hash(tempPassword, 10);
  //   staff.mustChangePassword = true;
  //   staff.updatedBy = adminId;

  //   await this.staffRepository.save(staff);

  //   //send email
  //   await this.mailService.sendStaffPasswordResetEmail(
  //     staff.email,
  //     staff.staffName,
  //     tempPassword,
  //   );
  //   this.logger.log(`Password reset for staff: ${staffId}`);
  //   return tempPassword;
  // }
  async logActivity(activityData: Partial<ActivityLog>): Promise<ActivityLog> {
    const activity = await this.activityLogRepository.create({
      ...activityData,
      performedAt: new Date(),
    });
    return await this.activityLogRepository.save(activity);
  }
  // ==================== HELPER METHODS ====================
  private generateTemporaryPassword(): string {
    const chars =
      'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(crypto.randomInt(chars.length));
    }
    return password;
  }

  // ==================== STATISTICS ====================
  async getStatistics() {
    const total = await this.staffRepository.count({
      where: { deletedAt: IsNull() },
    });
    const active = await this.staffRepository.count({
      where: { status: SectionStaffStatus.ACTIVE, deletedAt: IsNull() },
    });

    const bySection = await this.staffRepository
      .createQueryBuilder('staff')
      .select('staff.sectionName', 'section')
      .addSelect('staff.sectionName', 'section')
      .where('staff.sectionName')
      .getMany();

    return {
      total,
      active,
      bySection,
      inActive: total - active,
    };
  }
}
