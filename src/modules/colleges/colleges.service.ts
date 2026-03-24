import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { College } from './entities/college.entity';
import { IsNull, Repository, Unique } from 'typeorm';
import { CreateCollegeDto } from './dto/create-college.dto';
import { FilterCollegeDto } from './dto/filter-college.dto';
import { isInstance } from 'class-validator';
import { UUID } from 'crypto';
import { isNull } from 'util';

@Injectable()
export class CollegeService {
  private readonly logger = new Logger(CollegeService.name);
  constructor(
    @InjectRepository(College)
    private readonly collegeRepository: Repository<College>,
  ) {}

  async create(
    createCollegeDto: CreateCollegeDto,
    userId?: string,
  ): Promise<College> {
    try {
      const existingCollege = await this.collegeRepository.findOne({
        where: { collegeCode: createCollegeDto.collegeCode },
      });

      if (existingCollege) {
        throw new ConflictException(
          `college with code ${createCollegeDto.collegeCode} is already exist`,
        );
      }
      const college = this.collegeRepository.create({
        ...createCollegeDto,
        createdBy: userId,
      });
      const savedCollege = await this.collegeRepository.save(college);
      this.logger.log(`College created with ID:${savedCollege.id}`);

      return savedCollege;
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      this.logger.error(`Error creating college: ${error.message}`);
      throw new BadRequestException('Failed to create college');
    }
  }
  async findAll(filterCollegeDto: FilterCollegeDto): Promise<{
    data: College[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    try {
      const {
        search,
        collegeCategory,
        collegeType,
        district,
        taluk,
        communityCategory,
        isInCap,
        isActive,
        isAdmissionOpen,
        page = 1,
        limit = 10,
        sortBy = 'createAt',
        sortOrder = 'DESC',
      } = filterCollegeDto;

      console.log(isInCap);
      const queryBuilder = this.collegeRepository.createQueryBuilder('college');

      if (search) {
        queryBuilder.andWhere(
          `(college.collegeName LIKE :search OR college.collegeCode LIKE :search OR college.district LIKE :search OR college.taluk LIKE :search)`,
          { search: `%${search}%` },
        );
      }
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

      if (district) {
        queryBuilder.andWhere(`college.district LIKE :district`, {
          district: `%${district}%`,
        });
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

      queryBuilder.orderBy(`college.${sortBy}`, sortOrder);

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
      this.logger.error(`Error fetching colleges: ${error.message}`);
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
      });
      if (!college) {
        throw new NotFoundException(`College with ID ${id} is Not Found`);
      }
      return college;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error(`Error fetching college: ${error.message}`);
      throw new BadRequestException('Failed to fetch college');
    }
  }
  // async findByCollegeCode(collegeCode: string): Promise<College> {
  //   try {
  //     const college = this.collegeRepository.findOne({
  //       where: { collegeCode, deletedAt: IsNull() },
  //     });
  //     if (!college) {
  //       throw new NotFoundException(
  //         `college with college code: ${collegeCode} Not Found`,
  //       );
  //     }
  //   } catch (error) {}
  // }
}
