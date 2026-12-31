import { CollegeStaffDetailsDto } from '../dto/college-staff-details.dto';
import { QueryFailedError } from 'typeorm';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { SeatCapacityConfig } from '@/modules/seat-matrix/entities/college-course-capacity-config.entity';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';
import { CollegeQuotaList } from '@/modules/admission/entities/college-quota-list.entity';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { Admission } from '@/modules/admission/entities/admission.entity';
import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { College } from '@/modules/colleges/entities/college.entity';
import { DataSource, EntityManager, In, IsNull, Not, Repository, Unique } from 'typeorm';
import { CreateCollegeDto } from '@/modules/colleges/dto/create-college.dto';
import { FilterCollegeDto } from '@/modules/colleges/dto/filter-college.dto';
import { isInstance, isNumber } from 'class-validator';
import { UUID } from 'crypto';
import { isNull } from 'util';
import * as bcrypt from 'bcrypt';
import { UpdateCollegeDto } from '@/modules/colleges/dto/update-college.dto';
import { User } from '@/modules/users/entities/user.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { MailServices } from '@/modules/mail/mail.service';
import { AssignCoursesToCollegeDto } from '@/modules/colleges/dto/assign-course.dto';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Course } from '@/modules/courses/entities/course.entity';
import { CollegeResponseDto } from '@/modules/colleges/dto/response/college-response.dto';
import { PaginatedResult } from '@/common/interfaces/paginated-response.interface';
import { plainToInstance } from 'class-transformer';
// import { CollegeType } from '@/modules/colleges/enums/college-type.enum';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { CollegeType } from '@/modules/colleges/entities/college-type.entity';
import { CollegeTypeMapping } from '@/modules/colleges/entities/college-type-mapping.entity';
import { truncate } from 'fs';
import { UpdateCollegeCourseDto } from '@/modules/colleges/dto/update-college-course.dto';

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
    @InjectRepository(CollegeType)
    private readonly collegeTypeRepo: Repository<CollegeType>,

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

      const { courses, collegeTypes, ...collegeData } = createCollegeDto;
      if (collegeData.collegeCategory === CollegeCategory.SELF_FINANCE &&
          courses?.some(course => course.category === CourseCategory.AIDED))
        throw new BadRequestException('Self-financing colleges cannot offer aided courses');

      const college = queryRunner.manager.create(College, {
        ...collegeData,
        userId: savedUser.id,
        createdBy: userId,
      });

      const savedCollege = await queryRunner.manager.save(college);

      if (courses && courses.length > 0) {
        const courseIds = courses.map((course) => course.courseId);
        const existingCourses = await queryRunner.manager.findBy(Course, {
          id: In(courseIds),
        });

        if (existingCourses.length !== new Set(courseIds).size) {
          throw new BadRequestException(
            'One or more provided course IDs are invalid.',
          );
        }

        const collegeCourses = courses.map((course) =>
          queryRunner.manager.create(CollegeCourse, {
            collegeId: savedCollege.id,
            courseId: course.courseId,
            category: course.category,
            seatsCount: course.seatsCount,
            collegeSpecificFee: course.collegeSpecificFee,
            isActive: course.isActive ?? true,
          }),
        );

        await queryRunner.manager.save(CollegeCourse, collegeCourses);
      }

      await this.saveCollegeTypes(queryRunner.manager, savedCollege.id, collegeTypes);
      await queryRunner.commitTransaction();
      this.logger.log(`College created with ID:${savedCollege.id}`);

      await this.mailService.sendMail({
        to: savedUser.email,
        subject: 'Admission portal college account',
        text:
          'Your temporary password is ' +
          password +
          '. Request an email verification code before signing in and change your password.',
      });
      return { success: true, message: 'College created successfully.' };
    } catch (error) {
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      if (error instanceof BadRequestException) throw error;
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

  getOptions() {
    return this.collegeRepository.find({
      select: { id: true, collegeName: true, collegeCategory: true, isActive: true },
      where: { deletedAt: IsNull() },
      order: { collegeName: 'ASC', id: 'ASC' },
    });
  }

  private staffProfileScope(userId: string, collegeId: string) {
    if (!userId || !collegeId) throw new UnauthorizedException('College account required');
    return { id: collegeId, userId, isActive: true, deletedAt: IsNull() };
  }

  async getStaffDetails(userId: string, collegeId: string) {
    const college = await this.collegeRepository.findOne({
      where: this.staffProfileScope(userId, collegeId),
      select: {
        collegeName: true, collegeCode: true, collegeAddress: true, pincode: true,
        contactNumber: true, email: true, staffContacts: true,
      },
    });
    if (!college) throw new NotFoundException('Active college not found');
    return {
      collegeName: college.collegeName,
      collegeCode: college.collegeCode,
      collegeAddress: college.collegeAddress,
      pincode: college.pincode,
      contacts: {
        ...college.staffContacts,
        collegePhone: college.contactNumber ?? '',
        collegeEmail: college.email,
      },
    };
  }

  async updateStaffDetails(userId: string, collegeId: string, details: CollegeStaffDetailsDto) {
    const { collegePhone, collegeEmail, ...staffContacts } = details;
    try {
      const result = await this.collegeRepository.update(
        this.staffProfileScope(userId, collegeId),
        { contactNumber: collegePhone, email: collegeEmail.toLowerCase(), staffContacts, updatedBy: userId },
      );
      if (!result.affected) throw new NotFoundException('Active college not found');
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.code === 'ER_DUP_ENTRY') {
        throw new ConflictException('Another college already uses this email address.');
      }
      throw error;
    }
    return this.getStaffDetails(userId, collegeId);
  }

  async requireActiveCollege(userId: string) {
    if (!userId) throw new UnauthorizedException('Missing college account');
    const colleges = await this.collegeRepository.find({
      where: { userId, deletedAt: IsNull() },
      select: { id: true, collegeCode: true, collegeName: true, isActive: true },
      take: 2,
    });
    if (colleges.length !== 1 || !colleges[0].isActive) {
      throw new UnauthorizedException('Contact the university to check your college account mapping.');
    }
    const { id, collegeCode, collegeName } = colleges[0];
    return { id, collegeCode, collegeName };
  }

  async findAll(
    filterCollegeDto: FilterCollegeDto,
    includeInactive = false,
    includeCourses = true,
    authorizedCollegeId?: string,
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


      const queryBuilder = this.collegeRepository.createQueryBuilder('college');

      queryBuilder
        .select([
          'college.id',
          'college.collegeCode',
          'college.collegeName',
          'college.collegeCategory',
          'college.communityCategory',
          'college.isActive',
          'college.isInCap',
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
        .leftJoin('college.district', 'district');

      if (authorizedCollegeId) {
        queryBuilder.andWhere('college.id = :authorizedCollegeId', { authorizedCollegeId });
      }
      if (!includeInactive) queryBuilder.andWhere('college.isActive = :active', { active: true });

      if (search) {
        queryBuilder.andWhere(
          '(LOWER(college.collegeName) LIKE LOWER(:search) OR LOWER(college.collegeCode) LIKE LOWER(:search) OR LOWER(college.collegeCategory) LIKE LOWER(:search) OR LOWER(district.districtName) LIKE LOWER(:search) OR LOWER(college.taluk) LIKE LOWER(:search))',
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
        queryBuilder
          .innerJoin('college.typeMapping', 'typeMapping')
          .innerJoin('typeMapping.collegeType', 'selectedType')
          .andWhere('selectedType.code = :collegeType', { collegeType });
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
      ).addOrderBy('college.id', 'ASC');

      const skip = (page - 1) * limit;

      if (includeCourses) {
        queryBuilder
          .leftJoinAndSelect('college.collegeCourses', 'collegeCourses')
          .leftJoinAndSelect('collegeCourses.course', 'courses');
      }

      queryBuilder.skip(skip).take(limit);

      const [data, total] = await queryBuilder.getManyAndCount();

      // Transform raw entities to DTO instances (retains safety & field filtering)
      const dtoData = plainToInstance(CollegeResponseDto, data.map((college) => ({
        ...college,
        state: { id: college.state.id, name: college.state.stateName },
        district: { id: college.district.id, name: college.district.districtName },
      })), {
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
  async getCollegeDetails(id: string) {
    const college = await this.collegeRepository.findOne({
      where: { id, deletedAt: IsNull() },
      relations: { state: true, district: true, typeMapping: { collegeType: true } },
    });
    if (!college) throw new NotFoundException('College not found');
    const { typeMapping, district, state, ...details } = college;
    return {
      ...details,
      state: { id: state.id, name: state.stateName },
      district: { id: district.id, name: district.districtName },
      collegeTypes: typeMapping.map((mapping) => mapping.collegeType),
    };
  }

  async findOne(id: string): Promise<College> {
    try {
      const college = await this.collegeRepository.findOne({
        where: { id, deletedAt: IsNull() },
      });
      if (!college) {
        throw new NotFoundException(`College with ID ${id} is Not Found`);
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
  private async saveCollegeTypes(manager: EntityManager, collegeId: string, typeIds: string[]) {
    const collegeTypeIds = [...new Set(typeIds)];
    const count = await manager.countBy(CollegeType, { id: In(collegeTypeIds) });
    if (!collegeTypeIds.length || count !== collegeTypeIds.length)
      throw new BadRequestException('Select valid college types.');

    const current = await manager.findBy(CollegeTypeMapping, { collegeId });
    const removed = current.filter((mapping) => !collegeTypeIds.includes(mapping.collegeTypeId));
    const added = collegeTypeIds.filter((id) => !current.some((mapping) => mapping.collegeTypeId === id));
    if (removed.length) await manager.remove(CollegeTypeMapping, removed);
    if (added.length) {
      await manager.insert(CollegeTypeMapping, added.map((collegeTypeId) => ({ collegeId, collegeTypeId })));
    }
  }

  async update(id: string, updateCollegeDto: UpdateCollegeDto, userId?: string): Promise<College> {
    return this.dataSource.transaction(async (manager) => {
      const college = await manager.findOne(College, {
        where: { id, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!college) throw new NotFoundException('College not found');

      const { collegeTypes, courses, ...details } = updateCollegeDto;
      if (courses !== undefined) throw new BadRequestException('Manage courses through the college courses API');
      if (details.collegeCategory === CollegeCategory.SELF_FINANCE &&
          await manager.existsBy(CollegeCourse, { collegeId: id, category: CourseCategory.AIDED }))
        throw new ConflictException('This college still offers aided courses');
      if (details.collegeCode && details.collegeCode !== college.collegeCode &&
          await manager.existsBy(College, { collegeCode: details.collegeCode })) {
        throw new ConflictException('College code already exists');
      }
      if (collegeTypes !== undefined) await this.saveCollegeTypes(manager, id, collegeTypes);
      Object.assign(college, details, { updatedBy: userId });
      return manager.save(College, college);
    });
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
    const college = await this.collegeRepository.findOneBy({
      id: collegeId,
    });

    if (!college) {
      throw new NotFoundException(`College with ID "${collegeId}" not found`);
    }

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

    const courseIds = [...new Set(dto.courses.map((c) => c.courseId))];

    const validCourses = await this.courseRepository.find({
      where: { id: In(courseIds) },
      select: {
        id: true,
        courseName: true,
      },
    });

    if (validCourses.length !== courseIds.length) {
      throw new BadRequestException('One or more course IDs are invalid');
    }

    const courseNameMap = new Map(
      validCourses.map((item) => [item.id, item.courseName]),
    );

    const requestedPairs = new Set<string>();

    for (const item of dto.courses) {
      const key = JSON.stringify([item.courseId, item.category]);

      if (requestedPairs.has(key)) {
        throw new BadRequestException(
          `${courseNameMap.get(item.courseId)} is duplicated in the request.`,
        );
      }

      requestedPairs.add(key);
    }

    const existingRecords = await this.collegeCourseRepository.find({
      where: {
        collegeId,
        courseId: In(courseIds),
      },
      select: {
        courseId: true,
        category: true,
      },
    });

    const existingMap = new Set(
      existingRecords.map((record) =>
        JSON.stringify([record.courseId, record.category]),
      ),
    );

    for (const item of dto.courses) {
      const key = JSON.stringify([item.courseId, item.category]);

      if (existingMap.has(key)) {
        throw new ConflictException(
          `${courseNameMap.get(item.courseId)} already exists for this college.`,
        );
      }
    }

    const entities = dto.courses.map((item) =>
      this.collegeCourseRepository.create({
        collegeId,
        courseId: item.courseId,
        category: item.category,
        seatsCount: item.seatsCount,
        collegeSpecificFee: item.collegeSpecificFee,
      }),
    );

    return await this.collegeCourseRepository.save(entities);
  }
  /**
   * Get college statistics
   */
  async getCollegeWithCourses(collegeId: string): Promise<College> {
    const courses = await this.collegeRepository.findOne({
      where: { id: collegeId },
      relations: { collegeCourses: { course: true } },
    });

    if (!courses) {
      throw new NotFoundException(
        `No courses found for college ID: ${collegeId}`,
      );
    }

    return courses;
  }

  async getAllCollegeCourses(authorizedCollegeId?: string): Promise<CollegeCourse[]> {
    const collegeCourses = await this.collegeCourseRepository.find({
      where: authorizedCollegeId ? { collegeId: authorizedCollegeId } : {},
      relations: { college: true, course: true },
    });

    if (collegeCourses.length === 0) {
      throw new NotFoundException('College - Courses is empty');
    }

    return collegeCourses;
  }

  private async editableMapping(manager: EntityManager, id: string) {
    const mapping = await manager.findOne(CollegeCourse, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!mapping) throw new NotFoundException('College course mapping not found');

    const where = { collegeCourseId: id };
    if (
      await manager.exists(ApplicantOption, { where, withDeleted: true }) ||
      await manager.existsBy(SeatMatrix, where) ||
      await manager.existsBy(SeatVacancy, where) ||
      await manager.existsBy(GeneralRankListRun, where) ||
      await manager.existsBy(CollegeQuotaList, where) ||
      await manager.existsBy(Allotment, where) ||
      await manager.existsBy(Admission, where)
    ) {
      throw new ConflictException(
        'This mapping is already used by admissions, rankings or seat records. It cannot be changed or removed.',
      );
    }
    return mapping;
  }

  async updateCollegeCourses(id: string, dto: UpdateCollegeCourseDto): Promise<CollegeCourse> {
    return this.dataSource.transaction(async (manager) => {
      const mapping = await this.editableMapping(manager, id);
      if (dto.courseId !== undefined && dto.courseId !== mapping.courseId)
        throw new BadRequestException('Assign the new course separately');
      if (dto.category !== undefined && dto.category !== mapping.category) {
        const college = await manager.findOneByOrFail(College, { id: mapping.collegeId });
        if (college.collegeCategory === CollegeCategory.SELF_FINANCE && dto.category === CourseCategory.AIDED)
          throw new BadRequestException('Self-financing colleges cannot offer aided courses');
        if (await manager.existsBy(CollegeCourse, {
          collegeId: mapping.collegeId, courseId: mapping.courseId, category: dto.category,
        })) throw new ConflictException('This course and category are already assigned');
        mapping.category = dto.category;
      }
      if (dto.seatsCount !== undefined) {
        const capacity = await manager.findOneBy(SeatCapacityConfig, { collegeCourseId: id });
        if (capacity && dto.seatsCount > capacity.maxClassroomCapacity)
          throw new BadRequestException('Intake exceeds the configured classroom capacity');
        mapping.seatsCount = dto.seatsCount;
      }
      if (dto.collegeSpecificFee !== undefined) mapping.collegeSpecificFee = dto.collegeSpecificFee;
      return manager.save(CollegeCourse, mapping);
    });
  }

  async removeCollegeCourse(id: string) {
    return this.dataSource.transaction(async (manager) => {
      const mapping = await this.editableMapping(manager, id);
      if (await manager.existsBy(SeatCapacityConfig, { collegeCourseId: id }))
        throw new ConflictException('This mapping has a seat capacity configuration and cannot be removed');
      await manager.remove(CollegeCourse, mapping);
      return { message: 'Course removed from college' };
    });
  }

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
      const result = await this.collegeRepository.update(
        ids,
        updateData as any,
      );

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
      password += chars.charAt(randomInt(chars.length));
    }
    return password;
  }
}
