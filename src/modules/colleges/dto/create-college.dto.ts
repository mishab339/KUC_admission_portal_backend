import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CollegeCategory } from '../enums/college-category.enum';
import { CollegeCommunityCategory } from '../enums/college-community-category.enum';
import { CollegeType } from '../enums/college-type.enum';
import {
  ArrayMinSize,
  arrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  maxLength,
  MaxLength,
} from 'class-validator';

export class CreateCollegeDto {
  @ApiProperty({ example: 'CLG001', description: 'Unique college code' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  collegeCode!: string;

  @ApiProperty({ example: 'Government Arts and Science College' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  collegeName!: string;

  @ApiProperty({
    example: '123, Main Road, City Center',
    description: 'Full address of the college',
  })
  @IsString()
  @IsNotEmpty()
  collegeAddress!: string;

  @ApiProperty({
    enum: CollegeCategory,
    example: CollegeCategory.GOVERNMENT,
    description: 'Category of College',
  })
  @IsEnum(CollegeCategory)
  @IsNotEmpty()
  collegeCategory!: CollegeCategory;

  @ApiProperty({
    enum: CollegeType,
    example: [CollegeType.UG, CollegeType.PG],
    description: 'Types of course offered',
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(CollegeType, { each: true })
  collegeTypes!: CollegeType[];

  @ApiPropertyOptional({
    example: ['uuid-1', 'uuid-2'],
    description: 'List of course IDs offered by college',
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  courseIds?: string[];

  @ApiPropertyOptional({
    example: [{ id: 'uuid-1', category: 'Aided' }],
    description: 'List of course objects or IDs offered by college',
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  courses?: any[];

  @ApiPropertyOptional({
    description: 'Mapping of course ID to category (Aided/Non-Aided)',
  })
  @IsOptional()
  courseCategories?: Record<string, string>;


  @ApiProperty({ example: 'kannur', description: 'District name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  district!: string;

  @ApiProperty({ example: 'kannur', description: 'college taluk name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  taluk!: string;

  @ApiProperty({ example: '234675', description: 'college pin code' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9]{6}$/, { message: 'pincode must be 6 digits' })
  pincode!: string;

  @ApiProperty({ example: "false", description: 'Is INCAP enabled' })
  @IsBoolean()
  isInCap!: boolean;

  @ApiPropertyOptional({ example: 'kerala', description: 'state of college' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  state?: string;

  @ApiPropertyOptional({
    enum: CollegeCommunityCategory,
    example: CollegeCommunityCategory.BACKWARD_COMMUNITY,
    description: 'community category the college belongs to',
  })
  @IsEnum(CollegeCommunityCategory)
  @IsOptional()
  communityCategory?: CollegeCommunityCategory;

  @ApiProperty({ example: '0484-1234567', description: 'contact number' })
  @IsString()
  @MaxLength(15)
  contactNumber!: string;

  @ApiProperty({
    example: 'info@college.edu',
    description: 'college email address',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiPropertyOptional({
    example: 'https://www.college.edu',
    description: 'college website',
  })
  @IsUrl()
  @IsOptional()
  website?: string;

  @ApiPropertyOptional({
    example: 'A premier institution providing quality education',
    description: 'description about college',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/logo.png',
    description: 'Logo url',
  })
  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/image.png',
    description: 'College Image',
  })
  @IsOptional()
  @IsUrl()
  imageUrl?: string;

  @ApiProperty({ example: 'true', description: 'active status' })
  @IsBoolean()
  isActive!: boolean;

  @ApiProperty({ example: 'true', description: 'admission open status' })
  @IsBoolean()
  @IsOptional()
  isAdmissionOpen?: boolean;

  @ApiPropertyOptional({
    example: '2024-06-01',
    description: 'Admission start date',
  })
  @IsOptional()
  @IsDateString()
  admissionStartDate?: string;

  @ApiPropertyOptional({
    example: '2024-06-01',
    description: 'Admission start date',
  })
  @IsOptional()
  @IsDateString()
  admissionEndDate?: string;
}
