// src/modules/section-staff/dto/grant-permissions.dto.ts
import {
  IsArray,
  IsUUID,
  ArrayUnique,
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
    example: { dateRange: { from: '2026-06-01T00:00:00Z', to: '2026-07-01T00:00:00Z' } },
    description: 'Optional date range for this permission',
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
  permissions!: PermissionDto[];

  @ApiPropertyOptional({ type: [String], description: 'Grants to revoke in the same transaction' })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('all', { each: true })
  revokeIds?: string[];

  @ApiPropertyOptional({
    example: false,
    description: 'Replace existing permissions',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  replaceExisting?: boolean;
}
