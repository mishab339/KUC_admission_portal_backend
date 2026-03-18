import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CollegeService } from './colleges.service';
import { CreateCollegeDto } from './dto/create-college.dto';

@ApiTags('Colleges')
@Controller('colleges')
export class CollegeController {
  constructor(private readonly collegeService: CollegeService) {}

  @Post()
  @ApiOperation({ summary: 'Create new Colleges' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'College Created Successfully',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'College Code already exist',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid Input Data',
  })
  async create(@Body() createCollegeDto: CreateCollegeDto) {
    return this.collegeService.create(createCollegeDto);
  }
}
