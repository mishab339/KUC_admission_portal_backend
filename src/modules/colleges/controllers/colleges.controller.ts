import { CollegeStaffDetailsDto } from '../dto/college-staff-details.dto';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import {
  Body,
  Controller,
  Put,
  ForbiddenException,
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
import { UpdateCollegeCourseDto } from '@/modules/colleges/dto/update-college-course.dto';

@ApiTags('Colleges')
@Controller('colleges')
export class CollegeController {
  constructor(private readonly collegeService: CollegeService) {}

  private checkCollegeAccess(college: Pick<College, 'id' | 'collegeCode'> | undefined, id: string) {
    if (college && college.id !== id) throw new ForbiddenException('Access limited to your college');
  }

  @Get('me/staff-details')
  @Roles(UserRole.COLLEGE)
  @ApiOperation({ summary: 'View the signed-in college profile and staff contacts' })
  getStaffDetails(@CurrentUser('id') userId: string, @CurrentUser('college') college: Pick<College, 'id'>) {
    return this.collegeService.getStaffDetails(userId, college.id);
  }

  @Put('me/staff-details')
  @Roles(UserRole.COLLEGE)
  @ApiOperation({ summary: 'Replace office and staff contacts without changing login credentials' })
  @ApiResponse({ status: 409, description: 'College email is already in use' })
  updateStaffDetails(
    @CurrentUser('id') userId: string,
    @CurrentUser('college') college: Pick<College, 'id'>,
    @Body() details: CollegeStaffDetailsDto,
  ) {
    return this.collegeService.updateStaffDetails(userId, college.id, details);
  }

  @Get('options')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List lightweight college options for admin selectors' })
  getOptions() {
    return this.collegeService.getOptions();
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get college statistics' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Statistics Retrieved successfully',
  })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.VIEW)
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

  @Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.COLLEGE, UserRole.APPLICANT)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.VIEW)
  @Get()
  @ApiOperation({ summary: 'Get all colleges with filters and pagination' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Colleges Received successfully',
  })
  async findAll(
    @Query() filterCollegeDto: FilterCollegeDto,
    @CurrentUser('college') college: Pick<College, 'id'> | undefined,
    @CurrentUser('role') role: UserRole,
  ): Promise<PaginatedResult<CollegeResponseDto>> {
    const section = role === UserRole.SECTION;
    return this.collegeService.findAll(filterCollegeDto, section || role === UserRole.ADMIN, !section, college?.id);
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.COLLEGE, UserRole.APPLICANT)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.VIEW)
  @Get('/:id')
  @ApiOperation({ summary: 'Get college by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'College Retrieved Successfully',
  })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('college') college?: Pick<College, 'id' | 'collegeCode'>,
  ) {
    this.checkCollegeAccess(college, id);
    return this.collegeService.getCollegeDetails(id);
  }

  @Get('code/:code')
  @ApiOperation({ summary: 'Get college by college code' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'College retrieved successfully',
  })
  async findByCode(
    @Param('code') code: string,
    @CurrentUser('college') college?: Pick<College, 'collegeCode'>,
  ) {
    if (college && college.collegeCode !== code) throw new ForbiddenException('Access limited to your college');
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
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.UPDATE)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCollegeDto: UpdateCollegeDto,
  ) {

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
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.DELETE)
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
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.UPDATE)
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
  @Roles(UserRole.ADMIN)
  async permanentDelete(@Param('id', ParseUUIDPipe) id: string) {
    return this.collegeService.permanentDelete(id);
  }

  /**
   * Assign or update courses and seats for a specific college.
   * POST /colleges/:collegeId/courses
   *
   * Creates college-course mappings with seat allocations.
   * Returns the created/updated CollegeCourse entities.
   */
  @Post(':collegeId/courses')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Assign courses to a college with seat configuration',
    description:
      'Creates course assignments for a college, including seat allocations per quota category. ' +
      'Duplicate course and category pairs are rejected.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Courses assigned/updated successfully',
    type: [CollegeCourse],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College or course(s) not found',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid seat allocation data',
  })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.UPDATE)
  async addCoursesToCollege(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @Body() dto: AssignCoursesToCollegeDto,
  ): Promise<CollegeCourse[]> {
    return this.collegeService.addCoursesToCollege(collegeId, dto);
  }

  /**
   * Retrieve all courses assigned to a specific college with their configurations.
   * GET /colleges/:collegeId/courses
   */
  @Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.COLLEGE, UserRole.APPLICANT)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.VIEW)
  @Get(':collegeId/courses')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get all courses assigned to a college',
    description:
      'Retrieves the complete list of courses assigned to a specific college along with their seat configurations.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'College courses retrieved successfully',
    type: [College],
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College not found',
  })
  async GetCollegeWithCourses(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @CurrentUser('college') college?: Pick<College, 'id' | 'collegeCode'>,
  ): Promise<College> {
    this.checkCollegeAccess(college, collegeId);
    return this.collegeService.getCollegeWithCourses(collegeId);
  }

  @Patch('/college-courses/:collegeCourseId')
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.UPDATE)
  @ApiOperation({ summary: 'Edit an unused college course mapping' })
  updateCollegeCourse(
    @Param('collegeCourseId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCollegeCourseDto,
  ) {
    return this.collegeService.updateCollegeCourses(id, dto);
  }

  @Delete('college-courses/:collegeCourseId')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove an unused mapping and retain the master course' })
  removeCollegeCourse(@Param('collegeCourseId', ParseUUIDPipe) id: string) {
    return this.collegeService.removeCollegeCourse(id);
  }

  /**
   * Retrieve all college-course mappings across all colleges.
   * GET /colleges/college/courses
   */
  @Get('college/courses')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get all college-course mappings',
    description:
      'Retrieves all college-course assignments from all colleges in the system with complete configuration details.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'All college-course mappings retrieved',
    type: [CollegeCourse],
  })
  async getAllCollegeCourses(
    @CurrentUser('college') college?: Pick<College, 'id'>,
  ): Promise<CollegeCourse[]> {
    return this.collegeService.getAllCollegeCourses(college?.id);
  }

  @Patch('bulk/update')
  @ApiOperation({ summary: 'Bulk Update Colleges' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Colleges Updated Successfully',
  })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.COLLEGES, PermissionAction.UPDATE)
  async bulkUpdate(@Body() body: BulkUpdateCollegeDto) {
    return this.collegeService.bulkUpdate(body.ids, body.updateData);
  }
}
