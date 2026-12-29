import { validateCourseRules } from '@/modules/rules/validation/course-logic';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Course } from '@/modules/courses/entities/course.entity';
import { Subject } from '../academics/entities/plusTwo/academic-subject.entity';
import { In, IsNull, Not, Repository } from 'typeorm';
import { CreateCourseDto } from '@/modules/courses/dto/create-course.dto';
import { FilterCourseDto } from '@/modules/courses/dto/filter-course.dto';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { UpdateCourseDto } from '@/modules/courses/dto/update-course.dto';
import { AIService } from '@/common/ai/ai.service';
import { createEligibilityPrompt } from '@/common/ai/prompts/eligibility-rule.prompt';
import { createIndexPrompt } from '@/common/ai/prompts/index-rule.prompt';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';

const ACTIVE_COURSES_CACHE_KEY = 'courses:active_eligible:electives';

@Injectable()
export class CourseService {
  private readonly logger = new Logger(CourseService.name);
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    private readonly aiService: AIService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  private async checkRules(course: Course) {
    if (course.metadata && 'requiredElectiveRule' in course.metadata) {
      throw new BadRequestException(
        'Put elective requirements in eligibilityRule instead of metadata.requiredElectiveRule',
      );
    }
    const codes = validateCourseRules(course);
    if (!codes.size) return;
    const subjects = await this.courseRepository.manager.findBy(Subject, {
      subjectCode: In([...codes]),
      isActive: true,
      equivalentCode: IsNull(),
    });
    for (const subject of subjects) codes.delete(subject.subjectCode);
    if (codes.size)
      throw new BadRequestException(
        'Unknown canonical subject codes ' + [...codes].join(', '),
      );
  }

  private async invalidateCoursesCache(): Promise<void> {
    await this.cacheManager.del(ACTIVE_COURSES_CACHE_KEY);
    this.logger.debug('Active courses cache invalidated');
  }

  async create(
    createCourseDto: CreateCourseDto,
    userId?: string,
  ): Promise<Course> {
    try {
      const existingCourse = await this.courseRepository.findOne({
        where: { courseCode: createCourseDto.courseCode },
      });

      if (existingCourse) {
        throw new ConflictException(
          `Course with code ${createCourseDto.courseCode} Already exist`,
        );
      }

      const course = this.courseRepository.create({
        metadata: {},
        ...createCourseDto,
        createdBy: userId,
      });

      await this.checkRules(course);
      const savedCourse = await this.courseRepository.save(course);
      this.logger.log(`Course created : ${createCourseDto.courseCode}`);
      await this.invalidateCoursesCache();
      return savedCourse;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error creating course: ${error.message}`);
        throw new BadRequestException(
          `Failed to Create Course: ${error.message}`,
        );
      }
      throw new BadRequestException('Failed to Create Course');
    }
  }

  async createWithAI(createDto: any, userId?: string): Promise<Course> {
    try {
      if (
        createDto.eligibilityDescription &&
        createDto.eligibilityRule == null
      ) {
        this.logger.log('Generating eligibility rule using AI...');
        createDto.eligibilityRule = await this.aiService.generateJson(
          createEligibilityPrompt(createDto.eligibilityDescription),
        );
      }
      if (createDto.indexCalculationDescription && !createDto.indexRule) {
        this.logger.log('Generating index calculation rule using AI...');
        createDto.indexRule =
          // await this.aiRuleGeneratorService.generateIndexRule(
          //   createDto.indexCalculationDescription,
          // );
          await this.aiService.generateJson(
            createIndexPrompt(createDto.indexCalculationDescription),
          );
      }

      return await this.create(createDto, userId);
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error creating course with AI: ${error.message}`);
      }
      throw error;
    }
  }

  getOptions() {
    return this.courseRepository.find({
      select: { id: true, courseName: true, courseCode: true, courseType: true },
      where: { deletedAt: IsNull() },
      order: { courseName: 'ASC', id: 'ASC' },
    });
  }

  async findAll(filterDto: FilterCourseDto): Promise<{
    data: Course[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    try {
      const {
        search,
        courseType,
        isInCap,
        isActive,
        isAdmissionOpen,
        page = 1,
        limit = 10,
        sortBy = 'createdAt',
        sortOrder = 'DESC',
      } = filterDto;
      const queryBuilder = this.courseRepository.createQueryBuilder('course');
      queryBuilder.where('course.deletedAt IS NULL');
      if (search?.trim()) {
        const searchableFields = [
          'courseName', 'courseCode', 'eligibilityDescription',
          'indexCalculationDescription', 'courseDescription', 'eligibilityRule', 'indexRule',
        ];
        const conditions = searchableFields.map(
          (field) => `LOCATE(:search, LOWER(CAST(course.${field} AS CHAR))) > 0`,
        );
        queryBuilder.andWhere('(' + conditions.join(' OR ') + ')', {
          search: search.trim().toLowerCase(),
        });
      }
      if (courseType) {
        queryBuilder.andWhere('course.courseType = :courseType', {
          courseType,
        });
      }
      if (isInCap !== undefined) {
        queryBuilder.andWhere('course.isInCap = :isInCap', { isInCap });
      }
      if (isActive !== undefined) {
        queryBuilder.andWhere('course.isActive = :isActive', { isActive });
      }
      if (isAdmissionOpen !== undefined) {
        queryBuilder.andWhere('course.isAdmissionOpen = :isAdmissionOpen', {
          isAdmissionOpen,
        });
      }
      queryBuilder.orderBy(`course.${sortBy}`, sortOrder).addOrderBy('course.id', 'ASC');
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
        this.logger.error(`Error fetching courses: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch courses');
    }
  }

  async findOne(id: string): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!course) {
      throw new NotFoundException(`Course not found`);
    }
    return course;
  }

  async findByCode(courseCode: string): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { courseCode, deletedAt: IsNull() },
    });
    if (!course) {
      throw new NotFoundException(
        `Course with Course code ${courseCode} not found`,
      );
    }
    return course;
  }

  async findByType(courseType: CourseType): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { courseType, deletedAt: IsNull(), isActive: true },
      order: { courseName: 'ASC' },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }

  async update(
    id: string,
    updateCourseDto: UpdateCourseDto,
    userId?: string,
  ): Promise<Course> {
    try {
      const course = await this.findOne(id);
      if (
        updateCourseDto.courseCode &&
        updateCourseDto.courseCode !== course.courseCode
      ) {
        const existingCourse = await this.courseRepository.findOne({
          where: { courseCode: updateCourseDto.courseCode },
        });
        if (existingCourse) {
          throw new ConflictException('Course code Already Exist');
        }
      }
      // if (updateCourseDto.eligibilityRule) {
      //   const validation =
      //     this.ruleEngineService.validateEligibilityRuleStructure(
      //       updateCourseDto.eligibilityRule,
      //     );
      //   if (!validation.isValid) {
      //     throw new BadRequestException(
      //       `Invalid eligibility rule : ${validation.errors?.join(', ')}`,
      //     );
      //   }
      // }
      // if (updateCourseDto.indexCalculationRule) {
      //   const validation = this.ruleEngineService.validateIndexRuleStructure(
      //     updateCourseDto.indexCalculationRule,
      //   );
      //   if (!validation.isValid) {
      //     throw new BadRequestException(
      //       `Invalid index calculation rule: ${validation.errors.join(', ')}`,
      //     );
      //   }
      // }
      Object.assign(course, {
        ...updateCourseDto,
        updatedBy: userId,
      });
      await this.checkRules(course);
      const updateCourse = await this.courseRepository.save(course);
      this.logger.log(`Course updated: ${id}`);
      await this.invalidateCoursesCache();
      return updateCourse;
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      if (error instanceof Error) {
        this.logger.error(`Error updating course :${error.message}`);
      }
      throw new BadRequestException('Failed to update course');
    }
  }
  async remove(id: string): Promise<{ message: string }> {
    const course = await this.findOne(id);
    course.deletedAt = new Date();
    course.isActive = false;
    await this.courseRepository.save(course);
    await this.invalidateCoursesCache();
    this.logger.log(`Course soft deleted: ${id}`);
    return { message: 'Course deleted successfully' };
  }

  async restore(id: string): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { id, deletedAt: Not(IsNull()) },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    course.deletedAt = null;
    course.isActive = true;

    const restored = await this.courseRepository.save(course);
    await this.invalidateCoursesCache();
    this.logger.log(`Course restored: ${id}`);

    return restored;
  }
  // ==================== RULE VALIDATION & CALCULATION ====================
  // async validateApplicantEligibility(courseId: string, applicantData: any) {
  //   const course = await this.findOne(courseId);
  //   const result = this.ruleEngineService.validateEligibility(
  //     course.eligibilityRule,
  //     applicantData,
  //   );
  //   this.logger.log(
  //     `Eligibility validation for course ${courseId}: ${result.isValid}`,
  //   );

  //   return result;
  // }

  // async calculateApplicantIndex(courseId: string, applicantData: any) {
  //   const course = await this.findOne(courseId);
  //   const result = this.ruleEngineService.calculateIndex(
  //     course.indexCalculationRule,
  //     applicantData,
  //   );

  //   this.logger.log(
  //     `Index calculated for course ${courseId}: ${result.totalIndex}`,
  //   );

  //   return result;
  // }
  async getStatistics() {
    try {
      const total = await this.courseRepository.count({
        where: { deletedAt: IsNull() },
      });
      const active = await this.courseRepository.count({
        where: { isActive: true, deletedAt: IsNull() },
      });
      const isAdmissionOpen = await this.courseRepository.count({
        where: { isAdmissionOpen: true, deletedAt: IsNull() },
      });
      const byType = await this.courseRepository
        .createQueryBuilder('course')
        .select('course.courseType', 'type')
        .addSelect('COUNT(*)', 'count')
        .where('course.deletedAt IS NULL')
        .groupBy('course.courseType')
        .getRawMany();
      const isInCapCourses = await this.courseRepository.count({
        where: { isInCap: true, deletedAt: IsNull() },
      });

      return {
        total,
        active,
        inActive: total - active,
        isAdmissionOpen,
        isInCapCourses,
        byType,
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(`Error fetching statistics: ${error.message}`);
      }
      throw new BadRequestException('Failed to fetch statistics');
    }
  }
}
