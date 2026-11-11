// src/modules/section-staff/dto/grant-permissions.dto.ts
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsDateString,
  IsObject,
  ValidateNested,
  ArrayMinSize,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';

class PermissionDto {
  @ApiProperty({ enum: PermissionModule, example: PermissionModule.COLLEGES })
  @IsEnum(PermissionModule)
  module!: PermissionModule;

  @ApiProperty({
    enum: PermissionAction,
    isArray: true,
    example: [PermissionAction.VIEW, PermissionAction.CREATE],
  })
  @IsArray()
  @IsEnum(PermissionAction, { each: true })
  @ArrayMinSize(1)
  actions!: PermissionAction[];

  @ApiPropertyOptional({
    example: { sectionOnly: true },
    description: 'Optional constraints',
  })
  @IsOptional()
  @IsObject()
  constraints?: any;

  @ApiPropertyOptional({
    example: '2024-12-31T23:59:59Z',
    description: 'Permission expiry date',
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({
    example: 'Can manage colleges',
    description: 'Description',
  })
  @IsOptional()
  description?: string;
}

export class GrantPermissionsDto {
  @ApiProperty({
    type: [PermissionDto],
    description: 'Array of permissions to grant',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PermissionDto)
  @ArrayMinSize(1)
  permissions!: PermissionDto[];

  @ApiPropertyOptional({
    example: false,
    description: 'Replace existing permissions',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  replaceExisting?: boolean;
}
