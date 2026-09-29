import { IsEnum, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserStatus } from '@/modules/users/enums/user-status.enum';

export class UpdateStatusDto {
  @ApiProperty({
    enum: UserStatus,
    example: UserStatus.ACTIVE,
    description: 'New user status',
  })
  @IsEnum(UserStatus)
  @IsNotEmpty()
  status!: UserStatus;
}