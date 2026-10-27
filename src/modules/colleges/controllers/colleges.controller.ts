import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseFilters,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CollegeService } from '@/modules/colleges/services/colleges.service';
import { CreateCollegeDto } from '@/modules/colleges/dto/create-college.dto';
import { FilterCollegeDto } from '@/modules/colleges/dto/filter-college.dto';
import { UUID } from 'crypto';
import { UpdateCollegeDto } from '@/modules/colleges/dto/update-college.dto';
import path from 'path';
import { BulkUpdateCollegeDto } from '@/modules/colleges/dto/bulk-update-college.dto';
import { AuthGuard } from '@nestjs/passport';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { HttpExceptionFilter } from '@/common/filters/http-exception.filter';
import { PaginatedResult } from '@/common/interfaces/paginated-response.interface';
import { CollegeResponseDto } from '@/modules/colleges/dto/response/college-response.dto';
import { AssignCoursesToCollegeDto } from '@/modules/colleges/dto/assign-course.dto';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Public } from '@/modules/auth/decorator/public.decorator';
import { College } from '@/modules/colleges/entities/college.entity';

@ApiTags('Colleges')
@Controller('colleges')
export class CollegeController {
  constructor(private readonly collegeService: CollegeService) {}

  @Get('statistics')
  @ApiOperation({ summary: 'Get college statistics' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Statistics Retrieved successfully',
  })
  async getStatistics() {
    return this.collegeService.getStatistics();
  }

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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @UseFilters(HttpExceptionFilter)
  @Roles(UserRole.ADMIN)
  async create(@Body() createCollegeDto: CreateCollegeDto) {
    return this.collegeService.create(createCollegeDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all colleges with filters and pagination' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Colleges Received successfully',
  })
  async findAll(
    @Query() filterCollegeDto: FilterCollegeDto,
  ): Promise<PaginatedResult<CollegeResponseDto>> {
    console.log("helloo")
    return this.collegeService.findAll(filterCollegeDto);
  }

  @Get('/:id')
  @ApiOperation({ summary: 'Get college by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'College Retrieved Successfully',
  })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    console.log(id);
    return this.collegeService.findOne(id);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Get college by college code' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'College retrieved successfully',
  })
  async findByCode(@Param('code') code: string) {
    return this.collegeService.findByCollegeCode(code);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update College' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'college updated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College not found',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'College Already Exist',
  })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCollegeDto: UpdateCollegeDto,
  ) {
    console.log(updateCollegeDto)
    return this.collegeService.update(id, updateCollegeDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'soft delete college' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'college soft deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College not found',
  })
  async softDelete(@Param('id', ParseUUIDPipe) id: string) {
    return this.collegeService.softDelete(id);
  }

  @Patch(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'restore soft deleted college' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'college restored successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Deleted college not found',
  })
  async restore(@Param('id', ParseUUIDPipe) id: string) {
    console.log('id:' + id);
    return this.collegeService.restore(id);
  }

  @Delete(':id/permanent')
  @ApiOperation({ summary: 'Permanently delete college {irreversible}' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'College Permanently deleted',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College not found',
  })
  async permanentDelete(@Param('id', ParseUUIDPipe) id: string) {
    return this.collegeService.permanentDelete(id);
  }

  /**
   * Assign or update courses and seats for a specific college
   * POST /colleges/:collegeId/courses
   */
  @Post(':collegeId/courses')
  @HttpCode(HttpStatus.OK) // Returns 200 OK because it creates OR updates existing entries
  async addCoursesToCollege(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @Body() dto: AssignCoursesToCollegeDto,
  ): Promise<CollegeCourse[]> {
    return this.collegeService.addCoursesToCollege(collegeId, dto);
  }

  @Get(':collegeId/courses')
  @HttpCode(HttpStatus.OK) // Returns 200 OK because it creates OR updates existing entries
  async GetCollegeWithCourses(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
  ): Promise<College[]> {
    return this.collegeService.getCollegeWithCourses(collegeId);
  }

  @Get('college/courses')
  @HttpCode(HttpStatus.OK)
  async getAllCollegeCourses():Promise<CollegeCourse[]>{
    return this.collegeService.getAllCollegeCourses()
  }

  @Patch('bulk/update')
  @ApiOperation({ summary: 'Bulk Update Colleges' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Colleges Updated Successfully',
  })
  async bulkUpdate(@Body() body: BulkUpdateCollegeDto) {
    return this.collegeService.bulkUpdate(body.ids, body.updateData);
  }
}
