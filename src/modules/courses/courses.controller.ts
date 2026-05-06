import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { CourseService } from './courses.service';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CreateCourseDto } from './dto/create-course.dto';
import { FilterCourseDto } from './dto/filter-course.dto';
import { Request } from 'express';
import { UpdateCourseDto } from './dto/update-course.dto';
import { SWAGGER_TAGS } from '../../swagger/swagger.constants';

@ApiTags(SWAGGER_TAGS.COURSES)
@Controller('courses')
export class CourseController {
  constructor(private readonly coursesService: CourseService) {}

  @Post()
  @ApiOperation({ summary: 'Create new Course' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Course created' })
  async create(@Body() createCourseDto: CreateCourseDto) {
    const course = await this.coursesService.create(createCourseDto);

    return {
      statusCode: HttpStatus.CREATED,
      message: 'Course Create Successfully',
      data: course,
    };
  }
  @Get()
  @ApiOperation({ summary: 'Get all courses with filters' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Courses Retrieved' })
  async findAll(@Query() filterDto: FilterCourseDto, @Req() req: Request) {
    console.log(req.query);
    console.log(filterDto);
    const result = await this.coursesService.findAll(filterDto);

    return {
      status: HttpStatus.OK,
      message: 'Courses retrieved successfully',
      ...result,
    };
  }
  @Get('statistics')
  @ApiOperation({ summary: 'Get course statistics' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Statistics Retrieved' })
  async getStatistics() {
    const stats = await this.coursesService.getStatistics();
    return {
      status: HttpStatus.OK,
      message: 'Statistics retrieved successfully',
      data: stats,
    };
  }
  @Get('type/:type')
  @ApiOperation({ summary: 'Get courses by type' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Courses retrieved' })
  async findByType(@Param('type') type: string) {
    const courses = await this.coursesService.findByType(type as any);
    return {
      statusCode: HttpStatus.OK,
      message: 'Courses retrieved successfully',
      data: courses,
    };
  }
  @Get('code/:code')
  @ApiOperation({ summary: 'Get course by code' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Course retrieved' })
  async findByCode(@Param('code') code: string) {
    const course = await this.coursesService.findByCode(code);
    return {
      statusCode: HttpStatus.OK,
      message: 'Course retrieved successfully',
      data: course,
    };
  }
  @Get(':id')
  @ApiOperation({ summary: 'Get course by ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Course retrieved' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const course = await this.coursesService.findOne(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Course retrieved successfully',
      data: course,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update Course' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully updated courses',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCourseDto: UpdateCourseDto,
  ) {
    const course = await this.coursesService.update(id, updateCourseDto);

    return {
      status: HttpStatus.OK,
      message: 'Course updated successfully',
      data: course,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'soft delete course' })
  @ApiResponse({ status: HttpStatus.OK, description: 'course deleted' })
  async delete(@Param('id', ParseUUIDPipe) id: string) {
    await this.coursesService.remove(id);
    return {
      status: HttpStatus.OK,
      message: 'course updated successfully',
    };
  }
  @Patch(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore deleted course' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Course restored' })
  async restore(@Param('id', ParseUUIDPipe) id: string) {
    const course = await this.coursesService.restore(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Course restored successfully',
      data: course,
    };
  }
}
