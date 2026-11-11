import { IsArray, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { UpdateCollegeDto } from '@/modules/colleges/dto/update-college.dto';

export class BulkUpdateCollegeDto {
  @IsArray()
  @IsUUID('all', { each: true })
  ids: string[] = [];

  @ValidateNested()
  @Type(() => UpdateCollegeDto)
  updateData: UpdateCollegeDto = new UpdateCollegeDto;
}