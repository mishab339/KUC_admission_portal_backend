import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CollegeType } from '@/modules/colleges/entities/college-type.entity';
import { CreateCollegeTypeDto, UpdateCollegeTypeDto } from '@/modules/colleges/dto/college-type.dto';

// import { CollegeType } from '@/modules/colleges/services/entities/college-type.entity';
// import { CreateCollegeTypeDto } from '@/modules/colleges/services/dto/create-college-type.dto';
// import { UpdateCollegeTypeDto } from '@/modules/colleges/services/dto/update-college-type.dto';

@Injectable()
export class CollegeTypeService {
  constructor(
    @InjectRepository(CollegeType)
    private readonly collegeTypeRepository: Repository<CollegeType>,
  ) {}

  async create(
    createDto: CreateCollegeTypeDto,
  ): Promise<CollegeType> {
    const existing = await this.collegeTypeRepository.findOne({
      where: {
        code: createDto.code,
      },
    });

    if (existing) {
      throw new ConflictException(
        `College type with code '${createDto.code}' already exists`,
      );
    }

    const collegeType =
      this.collegeTypeRepository.create(createDto);

    return this.collegeTypeRepository.save(collegeType);
  }

  async findAll(): Promise<CollegeType[]> {
    return this.collegeTypeRepository.find({
      order: {
        name: 'ASC',
      },
    });
  }

  async findOne(id: string): Promise<CollegeType> {
    const collegeType =
      await this.collegeTypeRepository.findOne({
        where: { id },
      });

    if (!collegeType) {
      throw new NotFoundException(
        `College type with ID '${id}' not found`,
      );
    }

    return collegeType;
  }

  async update(
    id: string,
    updateDto: UpdateCollegeTypeDto,
  ): Promise<CollegeType> {
    const collegeType = await this.findOne(id);

    if (updateDto.code) {
      const existing =
        await this.collegeTypeRepository.findOne({
          where: {
            code: updateDto.code,
          },
        });

      if (existing && existing.id !== id) {
        throw new ConflictException(
          `College type with code '${updateDto.code}' already exists`,
        );
      }
    }

    Object.assign(collegeType, updateDto);

    return this.collegeTypeRepository.save(collegeType);
  }

  async remove(id: string): Promise<void> {
    const collegeType = await this.findOne(id);

    await this.collegeTypeRepository.remove(collegeType);
  }
}