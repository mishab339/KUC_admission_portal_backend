import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export const reservationCodes = [
  'GENERAL', 'SEBC_MU', 'SEBC_OBH', 'SEBC_ETB', 'SEBC_LC', 'SEBC_OBX', 'SC', 'ST', 'OTHERS',
];

class MasterEntryDto {
  @ApiProperty()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  name!: string;

  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;
}

export class ReligionDto extends MasterEntryDto {
  @ApiProperty()
  @Matches(/^[A-Z][A-Z0-9_]{0,19}$/)
  code!: string;
}

class ReligionMappingDto extends MasterEntryDto {
  @ApiProperty({ type: Number, nullable: true })
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(1)
  religionId!: number | null;
}

export class CategoryDto extends ReligionMappingDto {
  @ApiProperty({ enum: reservationCodes })
  @IsIn(reservationCodes)
  code!: string;
}

export class CasteDto extends ReligionMappingDto {
  @ApiProperty()
  @IsInt()
  @Min(1)
  categoryId!: number;
}
