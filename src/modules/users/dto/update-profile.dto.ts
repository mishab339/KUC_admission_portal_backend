import { ApiProperty } from '@nestjs/swagger';
import { ArrayMinSize, IsArray, IsEnum, IsNotEmpty } from 'class-validator';
import { UserStatus } from '../enums/user-status.enum';

export class BulkUpdateDto {
  @ApiProperty({
    example: ['uuid1', 'uuid2', 'uuid3'],
    description: 'Array of user IDs to update',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsNotEmpty({ each: true })
  userIds!: string[];

  @ApiProperty({
    enum: UserStatus,
    example: UserStatus.ACTIVE,
    description: 'Status to apply to all users',
  })
  @IsEnum(UserStatus)
  @IsNotEmpty()
  status!: UserStatus;
}
