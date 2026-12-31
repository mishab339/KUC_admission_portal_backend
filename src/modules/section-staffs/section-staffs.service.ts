import type { StaffGrant } from '@/modules/auth/decorator/permissions.decorator';
import { synchronizeStaffProfile } from './synchronize-staff-profile';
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
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { DataSource, EntityManager, In, IsNull, Repository } from 'typeorm';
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
import { ConfigService } from '@nestjs/config';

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
    private readonly configService: ConfigService,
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
      const staffName = createDto.staffName.trim();
      if (!staffName) throw new BadRequestException('Name cannot be blank');
      const phoneNumber = createDto.phoneNumber?.trim();
      const [existingStaff, existingUser] = await Promise.all([
        queryRunner.manager.exists(SectionStaff, {
          where: { email },
        }),
        queryRunner.manager.exists(User, {
          where: { email },
        }),
      ]);

      if (existingStaff) {
        throw new ConflictException('Section staff email already exists.');
      }

      if (existingUser) {
        throw new ConflictException('User with this email already exists.');
      }
      
      const isDevelopment =
        this.configService.get<string>('NODE_ENV') === 'development';

      const password = isDevelopment
        ? 'section@123'
        : this.generateTemporaryPassword();

      const user = await queryRunner.manager.create(User, {
        name: staffName,
        email,
        mobileNumber: phoneNumber,
        password,
        role: UserRole.SECTION,
        status: UserStatus.ACTIVE,
      });

      const savedUser = await queryRunner.manager.save(user);
      const sectionStaff = await queryRunner.manager.create(SectionStaff, {
        ...createDto,
        email,
        staffName,
        phoneNumber,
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
      const defaultModules = [
        PermissionModule.COLLEGES,
        PermissionModule.COURSES,
        PermissionModule.SEAT_MATRIX,
      ];
      await queryRunner.manager.insert(
        SectionStaffPermission,
        defaultModules.map((module) => ({
          staffId: savedStaff.id,
          module,
          action: PermissionAction.VIEW,
          grantedBy: adminId,
          isGranted: true,
        })),
      );

      this.logger.log(`Section staff created: ${savedStaff.id}`);

      await this.recordStaffChange(
        queryRunner.manager,
        adminId,
        savedStaff.id,
        ActivityType.CREATE,
        'Created section staff',
        { permissions: defaultModules.map((module) => module + '.view') },
      );
      await queryRunner.commitTransaction();
      void this.mailService.sendActivationEmail(
        savedUser.email,
        savedUser.name,
        password,
        sectionStaff.sectionName,
      );

      return savedStaff;
    } catch (error) {
      if (queryRunner.isTransactionActive)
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

  private async recordStaffChange(
    manager: EntityManager,
    adminId: string | undefined,
    staffId: string,
    activityType: ActivityType,
    description: string,
    metadata: Record<string, unknown> = {},
  ) {
    if (!adminId) throw new UnauthorizedException();
    const admin = await manager.findOneOrFail(User, {
      where: { id: adminId, role: UserRole.ADMIN },
      select: { name: true, email: true },
    });
    await manager.save(
      ActivityLog,
      manager.create(ActivityLog, {
        staffId: adminId,
        staffName: admin.name,
        staffEmail: admin.email,
        entityType: 'SectionStaff',
        entityId: staffId,
        module: PermissionModule.USER_MANAGEMENT,
        activityType,
        status: ActivityStatus.SUCCESS,
        description,
        metadata,
        performedAt: new Date(),
      }),
    );
  }

  private async lockStaff(manager: EntityManager, staffId: string) {
    const staff = await manager.findOne(SectionStaff, {
      where: { id: staffId, deletedAt: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!staff) throw new NotFoundException('Section staff not found');
    return staff;
  }

  async grantPermission(
    staffId: string,
    grantDto: GrantPermissionsDto,
    adminId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockStaff(manager, staffId);
      const permissions = manager.getRepository(SectionStaffPermission);
      const revoked = {
        isGranted: false,
        revokedBy: adminId,
        revokedAt: new Date(),
      };
      const revokeIds = grantDto.revokeIds ?? [];
      if (!grantDto.permissions.length && !revokeIds.length)
        throw new BadRequestException('Select at least one permission change');
      if (grantDto.replaceExisting && revokeIds.length)
        throw new BadRequestException(
          'Cannot combine replacement and individual revocations',
        );
      for (const id of revokeIds) {
        const grant = await permissions.findOneBy({
          id,
          staffId,
          isGranted: true,
        });
        if (!grant)
          throw new ConflictException(
            'Permissions changed. Reload before saving.',
          );
        await permissions.update(
          {
            staffId,
            module: grant.module,
            action: grant.action,
            isGranted: true,
          },
          revoked,
        );
      }
      if (grantDto.replaceExisting)
        await permissions.update({ staffId, isGranted: true }, revoked);
      const granted: SectionStaffPermission[] = [];
      const requested = new Set<string>();
      for (const permission of grantDto.permissions) {
        if (
          permission.expiresAt &&
          Date.parse(permission.expiresAt) <= Date.now()
        )
          throw new BadRequestException(
            'Permission expiry must be in the future',
          );
        const constraints = permission.constraints;
        if (
          constraints &&
          Object.keys(constraints).some((key) => key !== 'dateRange')
        )
          throw new BadRequestException(
            'Only date range restrictions are supported',
          );
        if (constraints && 'dateRange' in constraints) {
          const range = constraints.dateRange;
          if (
            !(Date.parse(range?.from) < Date.parse(range?.to)) ||
            Date.parse(range.to) <= Date.now()
          )
            throw new BadRequestException('Invalid permission date range');
        }
        for (const action of permission.actions) {
          const module = permission.module;
          if (
            module === PermissionModule.STUDENT_VERIFICATION &&
            ![
              PermissionAction.VIEW,
              PermissionAction.UPDATE,
              PermissionAction.APPROVE,
              PermissionAction.REJECT,
            ].includes(action)
          )
            throw new BadRequestException('Unsupported correction permission');
          const key = module + '.' + action;
          if (requested.has(key))
            throw new BadRequestException('Duplicate permission: ' + key);
          requested.add(key);
          if (!grantDto.replaceExisting)
            await permissions.update(
              { staffId, module, action, isGranted: true },
              revoked,
            );
          const row = permissions.create({
            staffId,
            module,
            action,
            grantedBy: adminId,
            description: permission.description,
            constraints: permission.constraints,
            expiresAt: permission.expiresAt
              ? new Date(permission.expiresAt)
              : undefined,
          });
          granted.push(await permissions.save(row));
        }
      }
      await this.recordStaffChange(
        manager,
        adminId,
        staffId,
        ActivityType.PERMISSION_CHANGE,
        'Updated permissions',
        {
          permissions: [...requested],
          revokeIds,
          replaceExisting: !!grantDto.replaceExisting,
        },
      );
      return granted;
    });
  }

  async revokePermission(
    staffId: string,
    permissionId: string,
    adminId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await this.lockStaff(manager, staffId);
      const permission = await manager.findOneBy(SectionStaffPermission, {
        id: permissionId,
        staffId,
        isGranted: true,
      });
      if (!permission)
        throw new NotFoundException('Active permission not found');
      const { module, action } = permission;
      // Older grants can contain duplicates for the same action.
      await manager.update(
        SectionStaffPermission,
        { staffId, module, action, isGranted: true },
        { isGranted: false, revokedBy: adminId, revokedAt: new Date() },
      );
      await this.recordStaffChange(
        manager,
        adminId,
        staffId,
        ActivityType.PERMISSION_CHANGE,
        'Revoked permission',
        { permissionId, module, action },
      );
      return { staffId, module, action, isGranted: false };
    });
  }

  // ==================== CHECK PERMISSION ====================

  admissionSchedule() {
    return this.dataSource.getRepository(SystemWindow).find({
      select: { key: true, label: true, startsAt: true, endsAt: true },
      where: { key: In(Object.values(WindowType)), isActive: true },
      order: { startsAt: 'ASC' },
    });
  }

  async requireActiveStaff(userId: string) {
    if (!userId) throw new UnauthorizedException();
    const staff = await this.staffRepository.findOne({
      select: { id: true, staffName: true },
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
    const [allowed] = await this.checkPermissions(staffId, [
      { module, action },
    ]);
    return allowed;
  }

  async checkPermissions(
    staffId: string,
    requested: StaffGrant[],
  ): Promise<boolean[]> {
    if (!staffId || !requested.length) return requested.map(() => false);
    const permissions = await this.permissionRepository.find({
      select: {
        module: true,
        action: true,
        isGranted: true,
        revokedAt: true,
        expiresAt: true,
        constraints: true,
      },
      where: requested.map(({ module, action }) => ({
        staffId,
        module,
        action,
        isGranted: true,
        revokedAt: IsNull(),
        staff: { status: SectionStaffStatus.ACTIVE, deletedAt: IsNull() },
      })),
    });
    const valid = permissions.filter((permission) => permission.isValid());
    return requested.map(({ module, action }) =>
      valid.some(
        (permission) =>
          permission.module === module && permission.action === action,
      ),
    );
  }
  async getStaffPermissions(
    staffId: string,
  ): Promise<SectionStaffPermission[]> {
    const grants = await this.permissionRepository.find({
      where: { staffId, isGranted: true },
      order: { createdAt: 'DESC' },
    });
    const unique = new Map<string, SectionStaffPermission>();
    for (const grant of grants) {
      const key = grant.module + '.' + grant.action;
      const current = unique.get(key);
      if (!current || (!current.isValid() && grant.isValid()))
        unique.set(key, grant);
    }
    return [...unique.values()];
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
      query.andWhere('log.performedAt >= :fromDate', {
        fromDate: filters.fromDate,
      });
    }

    if (filters.toDate) {
      query.andWhere('log.performedAt <= :toDate', { toDate: filters.toDate });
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
    return this.dataSource.transaction(async (manager) => {
      const staff = await this.lockStaff(manager, id);
      const { staffName, phoneNumber, ...staffDetails } = updateDto;
      await synchronizeStaffProfile(manager, staff, {
        name: staffName,
        phoneNumber,
      });
      Object.assign(staff, staffDetails, {
        updatedBy: adminId,
        updatedAt: new Date(),
      });
      const updated = await manager.save(staff);
      await this.recordStaffChange(
        manager,
        adminId,
        id,
        ActivityType.UPDATE,
        'Updated staff profile',
        { fields: Object.keys(updateDto) },
      );
      return updated;
    });
  }

  async updateStatus(
    id: string,
    status: SectionStaffStatus,
    adminId?: string,
  ): Promise<SectionStaff> {
    return this.dataSource.transaction(async (manager) => {
      const staff = await this.lockStaff(manager, id);
      const previousStatus = staff.status;
      if (status !== SectionStaffStatus.ACTIVE) {
        const account = await manager.findOneOrFail(SectionStaff, {
          where: { id },
          relations: { user: true },
        });
        await manager.update(User, account.user.id, { refreshToken: null });
      }
      staff.status = status;
      staff.updatedBy = adminId || '';
      const updated = await manager.save(staff);
      await this.recordStaffChange(
        manager,
        adminId,
        id,
        ActivityType.UPDATE,
        'Changed staff status',
        { previousStatus, status },
      );
      return updated;
    });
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
