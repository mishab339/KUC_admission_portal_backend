import { IsArray, IsEnum, IsNotEmpty, ArrayMinSize, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UserStatus } from '@/modules/users/enums/user-status.enum';

export class BulkUpdateDto {
  @ApiProperty({
    example: ['uuid1', 'uuid2', 'uuid3'],
    description: 'Array of user IDs to update',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsNotEmpty({ each: true })
  // @IsUUID('4',{each:true})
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
