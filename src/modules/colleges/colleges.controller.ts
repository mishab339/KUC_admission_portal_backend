import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CollegeService } from './colleges.service';
import { CreateCollegeDto } from './dto/create-college.dto';
import { FilterCollegeDto } from './dto/filter-college.dto';
import { UUID } from 'crypto';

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

  @Get()
  @ApiOperation({ summary: 'Get all colleges with filters and pagination' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Colleges Received successfully',
  })
  async findAll(@Query() filterCollegeDto: FilterCollegeDto) {
    console.log(filterCollegeDto);
    return this.collegeService.findAll(filterCollegeDto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get college by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'College Retrieved Successfully',
  })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    console.log(id);
    return this.collegeService.findOne(id);
  }
  
}
