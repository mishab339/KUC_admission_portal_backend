import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { College } from './entities/college.entity';
import { Repository } from 'typeorm';
import { CreateCollegeDto } from './dto/create-college.dto';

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

  
}
