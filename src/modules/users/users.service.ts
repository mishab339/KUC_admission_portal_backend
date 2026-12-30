import { synchronizeStaffProfile } from '@/modules/section-staffs/synchronize-staff-profile';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { SectionStaffStatus } from '@/modules/section-staffs/enum/section-staff-status.enum';
import { College } from '@/modules/colleges/entities/college.entity';
import { UnauthorizedException } from '@nestjs/common';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from '@/modules/users/entities/user.entity';
import {
  DataSource,
  DeepPartial,
  EntityManager,
  IsNull,
  MoreThan,
  Not,
  QueryResult,
  Repository,
} from 'typeorm';
import * as bcrypt from 'bcrypt';
import { CreateUserDto } from '@/modules/users/dto/create-user.dto';
import { FilterUserDto } from '@/modules/users/dto/filter-user.dto';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { UpdateUserDto } from '@/modules/users/dto/update-user.dto';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import { UpdateProfileDto } from '@/modules/users/dto/update-profile.dto';
import { BCRYPT_ROUNDS } from '@/common/constants/bcrypt.constant';
import { CreateApplicantUserDto } from '@/modules/users/dto/create-applicant-user.dto';
import { RegisterApplicantDto } from '@/modules/applications/dto/register-applicant.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  // ==================== CREATE ====================

  async create(
    userData: DeepPartial<User>,
    manager?: EntityManager,
  ): Promise<User> {
    const entityManager = manager?.getRepository(User) ?? this.userRepo;

    try {
      const emailInUse = await entityManager.exists({
        where: { email: userData.email },
      });
      if (emailInUse) throw new ConflictException('Email already exists');

      const user = entityManager.create(userData);
      const savedUser = await entityManager.save(user);

      this.logger.log(`User created: ${savedUser.id}`);

      return savedUser;
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error creating user`);
      }
      throw new BadRequestException('Failed to create user');
    }
  }

  // ==================== READ ====================

  async findAll(filterDto: FilterUserDto): Promise<{
    data: User[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    try {
      const {
        search,
        role,
        status,
        isEmailVerified,
        page = 1,
        limit = 10,
        sortBy = 'createdAt',
        sortOrder = 'DESC',
      } = filterDto;

      const queryBuilder = this.userRepo.createQueryBuilder('user')
        .select(['user.id', 'user.email', 'user.name', 'user.role', 'user.status', 'user.mobileNumber', 'user.isEmailVerified', 'user.createdAt']);

      // Filter out deleted users
      queryBuilder.where('user.deletedAt IS NULL');

      // apply filters
      if (search) {
        queryBuilder.andWhere(
          '(user.email LIKE :search OR user.name LIKE :search OR user.role LIKE :search OR user.status LIKE :search)',
          { search: `%${search}%` },
        );
      }

      if (role) {
        queryBuilder.andWhere('user.role = :role', { role });
      }

      if (status) {
        queryBuilder.andWhere('user.status = :status', { status });
      }

      if (isEmailVerified !== undefined) {
        queryBuilder.andWhere('user.isEmailVerified = :isEmailVerified', {
          isEmailVerified,
        });
      }

      // Sorting
      queryBuilder.orderBy(`user.${sortBy}`, sortOrder).addOrderBy('user.id', 'ASC');

      // Pagination
      const skip = (page - 1) * limit;
      queryBuilder.skip(skip).take(limit);

      const [data, total] = await queryBuilder.getManyAndCount();

      return {
        data,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error fetching users`);
      }
      throw new BadRequestException('Failed to fetch users');
    }
  }

  async findById(id: string): Promise<User> {
    const user = await this.userRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findStaffByEmail(email: string): Promise<User | null> {
    return await this.userRepo.findOne({
      where: { email, role: Not(UserRole.APPLICANT), deletedAt: IsNull() },
    });
  }

  async findByApplicationNumber(applicationNumber: string) {
    if (typeof applicationNumber !== 'string' || !applicationNumber.trim()) return null;
    return this.userRepo
      .createQueryBuilder('account')
      .innerJoin('account.applications', 'application')
      .addSelect(['application.id', 'application.applicationNumber'])
      .where('application.applicationNumber = :applicationNumber', {
        applicationNumber: applicationNumber.trim(),
      })
      .andWhere('account.role = :role', { role: UserRole.APPLICANT })
      .andWhere('account.deletedAt IS NULL')
      .getOne();
  }

  async findApplicationNumbersByEmail(email: string) {
    return this.userRepo
      .createQueryBuilder('account')
      .innerJoin('account.applications', 'application')
      .select('account.email', 'email')
      .addSelect('application.applicationNumber', 'applicationNumber')
      .where('account.email = :email', { email })
      .andWhere('account.role = :role', { role: UserRole.APPLICANT })
      .andWhere('account.deletedAt IS NULL')
      .orderBy('application.applicationNumber', 'ASC')
      .getRawMany<{ email: string; applicationNumber: string }>();
  }

  async findByResetToken(token: string): Promise<User | null> {
    return await this.userRepo.findOne({
      where: { resetPasswordToken: token, deletedAt: IsNull() },
    });
  }

  async findByVerificationToken(token: string): Promise<User | null> {
    return await this.userRepo.findOne({
      where: { emailVerificationToken: token, deletedAt: IsNull() },
    });
  }

  async findByRole(role: UserRole): Promise<User[]> {
    return await this.userRepo.find({
      where: { role, deletedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  // async findByCollegeId(collegeId: string): Promise<User[]> {
  //   const colleges = await this.userRepo.find({
  //     where: { collegeId, deletedAt: IsNull(), role: UserRole.COLLEGE },
  //     order: { createdAt: 'DESC' },
  //   });
  //   return colleges;
  // }
  // ==================== UPDATE ====================

  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    try {
      const user = await this.findById(id);

      if (user.role === UserRole.SECTION &&
          (updateUserDto.name !== undefined || updateUserDto.phoneNumber !== undefined)) {
        if (updateUserDto.role !== undefined || updateUserDto.status !== undefined)
          throw new ConflictException('Save section profile changes separately from role or status changes');
        return await this.updateSectionProfile(id, updateUserDto, false);
      }
      Object.assign(user, updateUserDto);
      const updatedUser = await this.userRepo.save(user);

      this.logger.log(`User updated: ${updatedUser.id}`);
      return updatedUser;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error updating user`);
      }
      throw new BadRequestException('Failed to update user');
    }
  }


  async startSession(id: string, refreshToken: string) {
    const result = await this.userRepo.update(
      { id, status: UserStatus.ACTIVE, deletedAt: IsNull() },
      { refreshToken, isRevoked: false },
    );
    if (result.affected !== 1) throw new UnauthorizedException();
  }

  async rotateSession(id: string, previousDigest: string, refreshToken: string) {
    const result = await this.userRepo.update(
      { id, refreshToken: previousDigest, status: UserStatus.ACTIVE, deletedAt: IsNull(), isRevoked: false },
      { refreshToken },
    );
    if (result.affected !== 1) throw new UnauthorizedException('Session expired');
  }

  async invalidateSession(id: string, currentDigest: string): Promise<void> {
    const result = await this.userRepo.update(
      { id, refreshToken: currentDigest },
      { isRevoked: true, refreshToken: null },
    );
    if (result.affected !== 1) throw new UnauthorizedException('Session expired');
  }

  private updateSectionProfile(id: string, changes: UpdateProfileDto, selfService: boolean) {
    return this.dataSource.transaction(async manager => {
      const staff = await manager.findOne(SectionStaff, {
        where: { user: { id }, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!staff) throw new ConflictException('No linked staff record found');
      if (selfService && staff.status !== SectionStaffStatus.ACTIVE)
        throw new UnauthorizedException('Staff account is inactive');

      const account = await synchronizeStaffProfile(manager, staff, changes);
      await manager.save(staff);
      return account;
    });
  }

  async updateProfile(id: string, updateDto: UpdateProfileDto): Promise<User> {
    const { name, phoneNumber } = updateDto;
    if (name === undefined && phoneNumber === undefined)
      throw new BadRequestException('Provide a name or phone number');
    const user = await this.findById(id);
    if (user.role === UserRole.SECTION)
      return this.updateSectionProfile(id, updateDto, true);
    await this.userRepo.update({ id, deletedAt: IsNull() }, { name, mobileNumber: phoneNumber });
    return this.findById(id);
  }

  async updatePassword(user: User, newPassword: string): Promise<void> {
    const password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const result = await this.userRepo.update(
      { id: user.id, password: user.password, deletedAt: IsNull() },
      { password, refreshToken: null, resetPasswordToken: null, resetPasswordExpires: null },
    );
    if (!result.affected) throw new ConflictException('Password changed. Sign in again.');
  }

  async updateStatus(userId: string, status: UserStatus, actorRole?: UserRole): Promise<User> {
    return this.dataSource.transaction(async manager => {
      const user = await manager.findOne(User, {
        where: { id: userId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw new NotFoundException('User not found');
      const applicant = user.role === UserRole.APPLICANT && user.status !== UserStatus.PENDING_VERIFICATION;
      const college = user.role === UserRole.COLLEGE && actorRole === UserRole.ADMIN;
      if ((!applicant && !college) || status === UserStatus.PENDING_VERIFICATION)
        throw new BadRequestException('Use the dedicated account or verification workflow');
      if (college && status === UserStatus.ACTIVE) {
        const linkedCollege = await manager.findOneBy(College, {
          userId, isActive: true, deletedAt: IsNull(),
        });
        if (!linkedCollege) throw new BadRequestException('An active linked college is required');
      }
      if (user.status !== status) {
        user.status = status;
        user.refreshToken = null;
        await manager.save(user);
      }
      return user;
    });
  }

  async updateRole(userId: string, role: UserRole): Promise<User> {
    const user = await this.findById(userId);
    user.role = role;
    const updatedUser = await this.userRepo.save(user);
    this.logger.log(`User role updated: ${userId} -> ${role}`);
    return updatedUser;
  }

  // ==================== DELETE ====================

  async softDelete(id: string): Promise<{ message: string }> {
    try {
      const user = await this.findById(id);
      user.deletedAt = new Date();
      user.status = UserStatus.INACTIVE;
      await this.userRepo.save(user);

      this.logger.log(`User soft deleted: ${id}`);
      return { message: 'User deleted successfully' };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      if (error instanceof Error) {
        this.logger.error(`Error deleting user`);
      }
      throw new BadRequestException('Failed to delete user');
    }
  }

  async restore(id: string): Promise<User> {
    const user = await this.userRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });

    if (!user) {
      throw new NotFoundException('Deleted user not fount');
    }

    user.deletedAt = null;
    user.status = UserStatus.ACTIVE;
    const restoredUser = await this.userRepo.save(user);

    this.logger.log(`User restored: ${id}`);
    return restoredUser;
  }

  async permanentDelete(id: string): Promise<{ message: string }> {
    const user = await this.userRepo.findOne({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.userRepo.remove(user);
    this.logger.warn(`User permanently deleted: ${id}`);

    return { message: 'User permanently deleted' };
  }

  // ==================== LOGIN TRACKING ====================

  async updateLastLogin(userId: string, ipAddress?: string): Promise<void> {
    await this.userRepo.update(userId, {
      lastLoginAt: new Date(),
      lastLoginIp: ipAddress,
    });
  }


  // ==================== LOGIN ATTEMPTS ====================

  async incrementLoginAttempt(userId: string): Promise<void> {
    const user = await this.findById(userId);
    user.incrementLoginAttempt();
    await this.userRepo.update(userId, { loginAttempts: user.loginAttempts, lockedUntil: user.lockedUntil });

    if (user.isLocked()) {
      this.logger.warn(`User account locked: ${userId}`);
    }
  }

  async resetLoginAttempts(userId: string): Promise<void> {
    const user = await this.findById(userId);
    user.resetLoginAttempts();
    await this.userRepo.update(userId, { loginAttempts: user.loginAttempts, lockedUntil: user.lockedUntil });
  }

  // ==================== TOKEN MANAGEMENT ====================

  async updateRefreshToken(
    userId: string,
    refreshToken: string | null,
  ): Promise<void> {
    await this.userRepo.update(userId, { refreshToken });
  }

  async setPasswordResetToken(userId: string, token: string, expires: Date) {
    await this.userRepo.update(userId, {
      resetPasswordToken: token,
      resetPasswordExpires: expires,
    });
  }

  async consumePasswordReset(digest: string, password: string) {
    const user = await this.findByResetToken(digest);
    if (
      !user ||
      !user.resetPasswordExpires ||
      user.resetPasswordExpires <= new Date()
    ) {
      throw new BadRequestException('Invalid or expired reset code');
    }
    const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const result = await this.userRepo.update(
      {
        id: user.id,
        deletedAt: IsNull(),
        resetPasswordToken: digest,
        resetPasswordExpires: MoreThan(new Date()),
      },
      {
        password: hash,
        resetPasswordToken: null,
        resetPasswordExpires: null,
        refreshToken: null,
      },
    );
    if (result.affected !== 1)
      throw new BadRequestException('Invalid or expired reset code');
  }

  async clearPasswordResetToken(userId: string): Promise<void> {
    await this.userRepo.update(userId, {
      resetPasswordToken: null,
      resetPasswordExpires: null,
    });
  }

  async updateVerificationToken(
    userId: string,
    token: string,
    expires: Date,
  ): Promise<void> {
    await this.userRepo.update(userId, {
      emailVerificationToken: token,
      emailVerificationExpires: expires,
    });
  }

  // ==================== EMAIL VERIFICATION ====================
  async verifyEmail(userId: string, token: string): Promise<void> {
    const result = await this.userRepo.update(
      {
        id: userId,
        status: UserStatus.PENDING_VERIFICATION,
        deletedAt: IsNull(),
        emailVerificationToken: token,
        emailVerificationExpires: MoreThan(new Date()),
      },
      {
        isEmailVerified: true,
        emailVerificationToken: null,
        emailVerificationExpires: null,
        status: UserStatus.ACTIVE,
      },
    );
    if (result.affected !== 1)
      throw new BadRequestException('Invalid or expired verification code');
    this.logger.log(`Email verified for user:${userId}`);
  }

  // ==================== USER STATUS ====================
  async suspendUser(userId: string, reason?: string): Promise<User> {
    const user = await this.updateStatus(userId, UserStatus.SUSPENDED);
    this.logger.log(`User suspender: ${userId}. Reason: ${reason || 'N/A'}`);
    return user;
  }

  async activateUser(userId: string): Promise<User> {
    const user = await this.updateStatus(userId, UserStatus.ACTIVE);
    await this.resetLoginAttempts(userId);
    this.logger.log(`User activated: ${userId}`);
    return user;
  }

  async deactivateUser(userId: string): Promise<User> {
    const user = await this.updateStatus(userId, UserStatus.INACTIVE);
    this.logger.log(`User deactivated: ${userId}`);
    return user;
  }

  // ==================== STATISTICS ====================

  async getUserStatistics() {
    try {
      const total = await this.userRepo.count({
        where: { deletedAt: IsNull() },
      });
      const active = await this.userRepo.count({
        where: { status: UserStatus.ACTIVE, deletedAt: IsNull() },
      });
      const pending = await this.userRepo.count({
        where: { status: UserStatus.PENDING_VERIFICATION, deletedAt: IsNull() },
      });
      const suspended = await this.userRepo.count({
        where: { status: UserStatus.SUSPENDED, deletedAt: IsNull() },
      });

      const inactive = await this.userRepo.count({
        where: { status: UserStatus.INACTIVE, deletedAt: IsNull() },
      });

      const byRole = await this.userRepo
        .createQueryBuilder('user')
        .select('user.role', 'role')
        .addSelect('COUNT(*)', 'count')
        .where('user.deletedAt IS NULL')
        .groupBy('user.role')
        .getRawMany();

      const recentUser = await this.userRepo.find({
        where: { deletedAt: IsNull() },
        order: { createdAt: 'DESC' },
        take: 10,
      });

      return {
        total,
        active,
        pending,
        suspended,
        inactive,
        byRole,
        recentUser,
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error fetching statistics`);
      }
      throw new BadRequestException('Failed to fetch statistics');
    }
  }
  async countByRole(role: UserRole): Promise<number> {
    return await this.userRepo.count({
      where: { role, deletedAt: IsNull() },
    });
  }

  async countByStatus(status: UserStatus): Promise<number> {
    return await this.userRepo.count({
      where: { status, deletedAt: IsNull() },
    });
  }

  // ==================== BULK OPERATIONS ====================

  async bulkUpdateStatus(
    userIds: string[],
    status: UserStatus,
  ): Promise<{ updated: number }> {
    try {
      const result = await this.userRepo.update(userIds, { status });
      this.logger.log(`Bulk status update: ${result.affected} users`);
      return { updated: result.affected || 0 };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error in bulk update`);
      }
      throw new BadRequestException('Failed to bulk update users');
    }
  }

  async bulkDelete(userIds: string[]): Promise<{ deleted: number }> {
    try {
      const result = await this.userRepo.update(userIds, {
        deletedAt: new Date(),
        status: UserStatus.INACTIVE,
      });

      this.logger.log(`Bulk delete: ${result.affected} users `);
      return { deleted: result.affected || 0 };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error in bulk delete`);
      }
      throw new BadRequestException('Failed to bulk delete users');
    }
  }

  async searchUsers(query: string): Promise<User[]> {
    return await this.userRepo
      .createQueryBuilder('user')
      .where('(user.email LIKE :query OR user.name LIKE :query)', {
        query: `%${query}%`,
      })
      .andWhere('user.deletedAt IS NULL')
      .limit(20)
      .getMany();
  }

  // ==================== VALIDATION ====================

  async validateUserExists(userId: string): Promise<boolean> {
    const exist = await this.userRepo.exists({
      where: { id: userId, deletedAt: IsNull() },
    });

    return exist;
  }

  async isEmailAvailable(email: string): Promise<boolean> {
    return !(await this.userRepo.exists({ where: { email } }));
  }

}
