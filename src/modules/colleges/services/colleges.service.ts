import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { College } from '../entities/college.entity';
import { DataSource, In, IsNull, Not, Repository, Unique } from 'typeorm';
import { CreateCollegeDto } from '../dto/create-college.dto';
import { FilterCollegeDto } from '../dto/filter-college.dto';
import { isInstance, isNumber } from 'class-validator';
import { UUID } from 'crypto';
import { isNull } from 'util';
import * as bcrypt from 'bcrypt';
import { UpdateCollegeDto } from '../dto/update-college.dto';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../users/enums/user-role.enum';
import { MailServices } from '../../mail/mail.service';
import { AssignCoursesToCollegeDto } from '../dto/assign-course.dto';
import { CollegeCourse } from '../entities/college-course.entity';
import { Course } from '../../courses/entities/course.entity';
import { CollegeResponseDto } from '../dto/response/college-response.dto';
import { PaginatedResult } from '../../../common/interfaces/paginated-response.interface';
import { plainToInstance } from 'class-transformer';
import { CollegeType } from '../enums/college-type.enum';
import { CollegeCategory } from '../enums/college-category.enum';
import { CourseCategory } from '../enums/course-category.enum';

@Injectable()
export class CollegeService {
  private readonly logger = new Logger(CollegeService.name);
  constructor(
    @InjectRepository(College)
    private readonly collegeRepository: Repository<College>,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepository: Repository<CollegeCourse>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,

    private readonly dataSource: DataSource,
    private readonly mailService: MailServices,
  ) {}

  async create(
    createCollegeDto: CreateCollegeDto,
    userId?: string,
  ): Promise<{ success: boolean; message: string }> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const password = await this.generateTemporaryPassword();
      // const saltOrRounds = 10;
      // const hashedPassword = await bcrypt.hash(temporaryPassword, saltOrRounds);
      const email = createCollegeDto.email.toLocaleLowerCase().trim();
      const existingUser = await queryRunner.manager.exists(User, {
        where: {
          email,
        },
      });

      if (existingUser) {
        throw new ConflictException(
          `User with email ${createCollegeDto.email} already exists`,
        );
      }

      const user = queryRunner.manager.create(User, {
        name: createCollegeDto.collegeName,
        email: createCollegeDto.email,
        mobileNumber: createCollegeDto.contactNumber,
        password,
        role: UserRole.COLLEGE,
      });

      const savedUser = await queryRunner.manager.save(user);

      const [existingCode, existingEmail] = await Promise.all([
        queryRunner.manager.exists(College, {
          where: { collegeCode: createCollegeDto.collegeCode },
        }),
        queryRunner.manager.exists(College, {
          where: { email },
        }),
      ]);

      if (existingCode) {
        throw new ConflictException(
          `college with code ${createCollegeDto.collegeCode} is already exist`,
        );
      }
      if (existingEmail) {
        throw new ConflictException(
          `college with Email ${createCollegeDto.email} is already exist`,
        );
      }

      let courseEntities: Course[] = [];
      const rawCourses = createCollegeDto.courses || createCollegeDto.courseIds || [];
      const courseIdList: string[] = Array.isArray(rawCourses)
        ? rawCourses.map((c: any) => (typeof c === 'string' ? c : c.id)).filter(Boolean)
        : [];
      if (courseIdList.length > 0) {
        courseEntities = await queryRunner.manager.find(Course, {
          where: { id: In(courseIdList) },
        });
      }

      const courseCategories: Record<string, string> = { ...(createCollegeDto.courseCategories || {}) };
      if (Array.isArray(createCollegeDto.courses)) {
        for (const c of createCollegeDto.courses) {
          if (typeof c === 'object' && c && c.id && c.category) {
            courseCategories[c.id] = c.category;
          }
        }
      }
      const { courses, courseIds, ...restDto } = createCollegeDto as any;
      const college = queryRunner.manager.create(College, {
        ...restDto,
        user: savedUser,
        userId: savedUser.id,
        courses: courseEntities,
        courseCategories,
        createdBy: userId,
      });

      const savedCollege = await queryRunner.manager.save(college);
      this.attachCourseCategories(savedCollege);
      await queryRunner.commitTransaction();
      this.logger.log(`College created with ID:${savedCollege.id}`);

      void this.mailService.sendActivationEmail(
        savedUser.email,
        savedUser.name,
        password,
      );
      return { success: true, message: 'College created successfully.' };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      if (error instanceof ConflictException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error creating college: ${error.message}`);
      }
      throw new BadRequestException('Failed to create college');
    } finally {
      await queryRunner.release();
    }
  }

  async findAll(
    filterCollegeDto: FilterCollegeDto,
  ): Promise<PaginatedResult<CollegeResponseDto>> {
    try {
      const {
        search,
        collegeCategory,
        collegeType,
        districtId,
        stateId,
        taluk,
        communityCategory,
        isInCap,
        isActive,
        isAdmissionOpen,
        page = 1,
        limit = 10,
        sortBy,
        sortOrder = 'DESC',
      } = filterCollegeDto;

      console.log(isInCap);
      const queryBuilder = this.collegeRepository.createQueryBuilder('college');
      queryBuilder.leftJoinAndSelect('college.courses', 'courses');

      queryBuilder
        .select([
          'college.id',
          'college.collegeCode',
          'college.collegeName',
          'college.collegeCategory',
          'college.communityCategory',
          'college.isAdmissionOpen',
          'college.contactNumber',
          'college.email',
          'college.websiteUrl',
          'college.logoUrl',
          'college.createdAt',
          'state.id',
          'state.stateName',
          'district.id',
          'district.districtName',
        ])
        .leftJoin('college.state', 'state')
        .leftJoin('college.district', 'district')
        .where('college.isActive = :isActive', { isActive: true });

      if (search) {
        queryBuilder.andWhere(
          '(LOWER(college.collegeName) LIKE LOWER(:search) OR LOWER(college.collegeCode) LIKE LOWER(:search))',
          { search: `%${search}%` },
        );
      }
      if (districtId)
        queryBuilder.andWhere('college.districtId = :districtId', {
          districtId,
        });
      if (stateId)
        queryBuilder.andWhere('college.stateId = :stateId', { stateId });

      if (collegeCategory) {
        queryBuilder.andWhere(`college.collegeCategory LIKE :collegeCategory`, {
          collegeCategory,
        });
      }

      if (collegeType) {
        queryBuilder.andWhere(
          `FIND_IN_SET(:collegeType, college.collegeTypes)`,
          {
            collegeType,
          },
        );
      }

      if (taluk) {
        queryBuilder.andWhere(`college.taluk LIKE :taluk`, {
          taluk: `%${taluk}%`,
        });
      }

      if (communityCategory) {
        queryBuilder.andWhere(
          `college.communityCategory = :communityCategory`,
          { communityCategory },
        );
      }

      if (isInCap != undefined) {
        queryBuilder.andWhere(`college.isInCap = :isInCap`, { isInCap });
      }
      if (isActive != undefined) {
        queryBuilder.andWhere(`college.isActive = :isActive`, { isActive });
      }

      if (isAdmissionOpen != undefined) {
        queryBuilder.andWhere(`college.isAdmissionOpen = :isAdmissionOpen`, {
          isAdmissionOpen,
        });
      }

      queryBuilder.andWhere(`college.deletedAt IS NULL`);

      queryBuilder.orderBy(
        `college.${sortBy || 'createdAt'}`,
        sortOrder || 'DESC',
      );

      const skip = (page - 1) * limit;
      queryBuilder.leftJoinAndSelect('college.courses', 'courses');
      queryBuilder.skip(skip).take(limit);

      const [data, total] = await queryBuilder.getManyAndCount();
      this.attachCourseCategories(data);

      // Transform raw entities to DTO instances (retains safety & field filtering)
      const dtoData = plainToInstance(CollegeResponseDto, data, {
        excludeExtraneousValues: true,
      });

      return {
        data: dtoData,
        meta: {
          totalItems: total,
          itemCount: dtoData.length,
          itemsPerPage: limit,
          totalPages: Math.ceil(total / limit),
          currentPage: page,
        },
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error fetching colleges: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch colleges');
    }
  }
  /**
   * Find one college by ID
   */
  async findOne(id: string): Promise<College> {
    try {
      const college = await this.collegeRepository.findOne({
        where: { id, deletedAt: IsNull() },
        relations: ['courses'],
      });
      if (!college) {
        throw new NotFoundException(`College with ID ${id} is Not Found`);
      }
      this.attachCourseCategories(college);
      return college;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error fetching college: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch college');
    }
  }
  async findByEmail(email: string): Promise<College> {
    try {
      const college = await this.collegeRepository.findOne({
        where: { email, deletedAt: IsNull() },
      });
      if (!college) {
        throw new NotFoundException(`College with Email ${email} is Not Found`);
      }
      return college;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error fetching college: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch college');
    }
  }
  async findByCollegeCode(collegeCode: string): Promise<College> {
    try {
      const college = await this.collegeRepository.findOne({
        where: { collegeCode, deletedAt: IsNull() },
      });
      if (!college) {
        throw new NotFoundException(
          `college with college code: ${collegeCode} Not Found`,
        );
      }
      return college;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error('Error fetching college by code: ${error.message}');
      throw new BadRequestException('Failed to fetch college');
    }
  }
  async update(
    id: string,
    updateCollegeDto: UpdateCollegeDto,
    userId?: string,
  ): Promise<College> {
    try {
      const college = await this.findOne(id);
      if (
        updateCollegeDto.collegeCode &&
        updateCollegeDto.collegeCode !== college.collegeCode
      ) {
        const existingCollege = await this.findByCollegeCode(
          updateCollegeDto.collegeCode,
        );
        if (existingCollege) {
          throw new ConflictException(
            `college with code ${updateCollegeDto.collegeCode} Already exist`,
          );
        }
      }
      const rawCourses = updateCollegeDto.courses || updateCollegeDto.courseIds;
      if (rawCourses !== undefined && Array.isArray(rawCourses)) {
        const courseIdList = rawCourses.map((c: any) => (typeof c === 'string' ? c : c.id)).filter(Boolean);
        if (courseIdList.length > 0) {
          college.courses = await this.dataSource.getRepository(Course).find({
            where: { id: In(courseIdList) },
          });
        } else {
          college.courses = [];
        }
      }
      const updatedCategories = { ...(college.courseCategories || {}) };
      if (Array.isArray(updateCollegeDto.courses)) {
        for (const c of updateCollegeDto.courses) {
          if (typeof c === 'object' && c && c.id && c.category) {
            updatedCategories[c.id] = c.category;
          }
        }
      }
      const { courses, courseIds, courseCategories, ...restUpdate } = updateCollegeDto as any;
      Object.assign(college, {
        ...restUpdate,
        courseCategories: { ...updatedCategories, ...(courseCategories || {}) },
        updatedBy: userId,
      });
      const updatedCollege = await this.collegeRepository.save(college);
      this.attachCourseCategories(updatedCollege);
      this.logger.log(`college updated with ID:${id}`);
      return updatedCollege;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error updating college: ${error.message}`);
      }
      throw new BadRequestException('Failed to update college');
    }
  }
  /**
   * Soft delete college
   */
  async softDelete(id: string): Promise<{ message: string }> {
    try {
      const college = await this.findOne(id);
      if (college.deletedAt) {
        throw new BadRequestException('College Already Deleted');
      }
      college.deletedAt = new Date();
      college.isActive = false;

      await this.collegeRepository.save(college);
      this.logger.log(`college soft deleted with ID: ${id}`);
      return { message: 'college deleted Successfully' };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error deleting college: ${error.message}`);
      }
      throw new BadRequestException('Failed to soft delete college');
    }
  }
  /**
   * Restore soft deleted college
   */
  async restore(id: string): Promise<College> {
    try {
      const college = await this.collegeRepository.findOne({
        where: { id, deletedAt: Not(IsNull()) },
      });
      console.log(college);
      if (!college) {
        throw new NotFoundException(
          `Delete college with ID ${id} is not found`,
        );
      }
      college.deletedAt = null;
      college.isActive = true;

      const restoredCollege = await this.collegeRepository.save(college);
      this.logger.log(`college restored with ID: ${id}`);
      return restoredCollege;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error restoring college: ${error.message}`);
      }
      throw new BadRequestException('Failed to restore college');
    }
  }
  /**
   * Hard delete college (permanent)
   */
  async permanentDelete(id: string): Promise<{ message: string }> {
    try {
      const college = await this.collegeRepository.findOne({ where: { id } });
      if (!college) {
        throw new NotFoundException(`college with ID: ${id} Not Found`);
      }
      await this.collegeRepository.remove(college);
      this.logger.warn(`college permanently deleted with ID: ${id}`);
      return { message: 'College Permanently deleted' };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(
          `Error permanently deleting colleges: ${error.message}`,
        );
      }
      throw new BadRequestException('Failed to permanently delete college');
    }
  }

  async addCoursesToCollege(
    collegeId: string,
    dto: AssignCoursesToCollegeDto,
  ): Promise<CollegeCourse[]> {
    // 1. Verify college exists
    const college = await this.collegeRepository.findOneBy({
      id: collegeId,
    });

    if (!college) {
      throw new NotFoundException(`College with ID "${collegeId}" not found`);
    }

    // 2. Business Rule: UNAIDED colleges CANNOT select AIDED courses
    if (college.collegeCategory === CollegeCategory.SELF_FINANCE) {
      const hasAidedCourses = dto.courses.some(
        (c) => c.category === CourseCategory.AIDED,
      );

      if (hasAidedCourses) {
        throw new BadRequestException(
          `Unaided colleges are not allowed to select ${CourseCategory.AIDED} courses.`,
        );
      }
    }

    const courseIds = dto.courses.map((c) => c.courseId);

    // 2. Validate all provided course IDs exist
    const validCourses = await this.courseRepository.findBy({
      id: In(courseIds),
    });

    if (validCourses.length !== courseIds.length) {
      throw new BadRequestException('One or more course IDs are invalid');
    }

    // 3. Prepare or update CollegeCourse entries
    const collegeCourseEntities: Partial<CollegeCourse>[] = [];

    for (const item of dto.courses) {
      // Check if this pairing already exists
      let record = await this.collegeCourseRepository.findOneBy({
        collegeId,
        courseId: item.courseId,
        category: item.category,
      });

      if (record) {
        // Update seatsCount if it already exists
        record.seatsCount = item.seatsCount;
        if (item.collegeSpecificFee !== undefined) {
          record.collegeSpecificFee = item.collegeSpecificFee;
        }
      } else {
        // Create new entry
        record = this.collegeCourseRepository.create({
          collegeId,
          courseId: item.courseId,
          category: item.category,
          seatsCount: item.seatsCount,
          collegeSpecificFee: item.collegeSpecificFee,
        });
      }

      collegeCourseEntities.push(record);
    }

    // 4. Save and return updated mappings
    return await this.collegeCourseRepository.save(collegeCourseEntities);
  }
  /**
   * Get college statistics
   */
  async getStatistics(): Promise<any> {
    try {
      const total = await this.collegeRepository.count({
        where: { deletedAt: IsNull() },
      });
      const active = await this.collegeRepository.count({
        where: { isActive: true, deletedAt: IsNull() },
      });
      const isAdmissionOpen = await this.collegeRepository.count({
        where: { isAdmissionOpen: true, deletedAt: IsNull() },
      });

      const byCategory = await this.collegeRepository
        .createQueryBuilder('college')
        .select('college.collegeCategory', 'category')
        .addSelect('COUNT(*)', 'count')
        .where('college.deletedAt IS NULL')
        .groupBy('college.collegeCategory')
        .getRawMany();

      const byDistrict = await this.collegeRepository
        .createQueryBuilder('college')
        .select('college.district', 'district')
        .addSelect('COUNT(*)', 'count')
        .where('college.deletedAt IS NULL')
        .groupBy('college.district')
        .orderBy('count', 'DESC')
        .limit(10)
        .getRawMany();

      return {
        total,
        active,
        isAdmissionOpen,
        inActive: total - active,
        byCategory,
        topDistrict: byDistrict,
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error fetching statistics: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch statistics');
    }
  }
  /**
   * Bulk update colleges
   */
  async bulkUpdate(
    ids: string[],
    updateData: Partial<UpdateCollegeDto>,
  ): Promise<{ updated: number }> {
    try {
      const result = await this.collegeRepository.update(ids, updateData as any);

      this.logger.log(`Bulk updated ${result.affected} colleges`);

      return { updated: result.affected || 0 };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error in bulk update: ${error.message}`);
      }
      throw new BadRequestException('Failed to bulk Update colleges');
    }
  }

  // ==================== HELPER METHODS ====================
  private generateTemporaryPassword(): string {
    const chars =
      'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%';
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
  }

  private attachCourseCategories(colleges: College | College[] | undefined | null): void {
    if (!colleges) return;
    const list = Array.isArray(colleges) ? colleges : [colleges];
    for (const item of list) {
      if (item && item.courses && Array.isArray(item.courses)) {
        item.courses.forEach((c: any) => {
          c.category = item.courseCategories?.[c.id] || 'Aided';
        });
      }
    }
  }
}
