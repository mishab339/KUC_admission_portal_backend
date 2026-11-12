import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@/modules/users/enums/user-role.enum';

export class UpdateRoleDto {
  @ApiProperty({
    enum: UserRole,
    example: UserRole.APPLICANT,
    description: 'New user role',
  })
  @IsEnum(UserRole)
  @IsNotEmpty()
  role!: UserRole;
}