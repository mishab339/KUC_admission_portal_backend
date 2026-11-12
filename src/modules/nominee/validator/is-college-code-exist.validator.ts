import { College } from '@/modules/colleges/entities/college.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { In, Repository } from 'typeorm';

@ValidatorConstraint({ name: 'isCollegeCodeExist', async: true })
@Injectable()
export class IsCollegeCodeExistConstraint implements ValidatorConstraintInterface {
  constructor(
    @InjectRepository(College)
    private readonly collegeRepository: Repository<College>,
  ) {}
  async validate(
    collegeCodes: string[],
    args: ValidationArguments,
  ): Promise<boolean> {
    if (
      !collegeCodes ||
      !Array.isArray(collegeCodes) ||
      collegeCodes.length === 0
    ) {
      return true; // Let @IsNotEmpty or other decorators handle empty states
    }

    // Query the count of colleges matching the provided codes
    const foundColleges = await this.collegeRepository.find({
      where: { collegeCode: In(collegeCodes) },
      select: ['collegeCode'],
    });

    const foundCodes = foundColleges.map((college) => college.collegeCode);

    // 2. Identify which codes from the input are missing in the database
    const missingCodes = collegeCodes.filter(
      (code) => !foundCodes.includes(code),
    );

    // 3. If any are missing, attach them to the DTO object temporarily and fail validation
    if (missingCodes.length > 0) {
      (args.object as any)[`${args.property}_missing`] = missingCodes;
      return false;
    }
    // If the count matches the array length, all codes are valid
    return true;
  }
  defaultMessage(validationArguments?: ValidationArguments): string {
    // 4. Retrieve the missing codes to construct a precise error message
    const missingCodes = (validationArguments?.object as any)[
      `${validationArguments?.property}_missing`
    ];

    if (missingCodes && missingCodes.length > 0) {
      return `The following college codes do not exist in the system: ${missingCodes.join(', ')}`;
    }

    return 'One or more provided college codes do not exist.';
  }
}
