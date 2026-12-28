import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule as GrantModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction as GrantAction } from '@/modules/section-staffs/enum/permission-action.enum';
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
  UseGuards,
} from '@nestjs/common';
import { CourseService } from '@/modules/courses/courses.service';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateCourseDto } from '@/modules/courses/dto/create-course.dto';
import { FilterCourseDto } from '@/modules/courses/dto/filter-course.dto';
import { Request } from 'express';
import { UpdateCourseDto } from '@/modules/courses/dto/update-course.dto';
import { SWAGGER_TAGS } from '@/swagger/swagger.constants';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CreateCourseAIDto } from '@/modules/courses/dto/create-course-ai.dto';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Public } from '@/modules/auth/decorator/public.decorator';
import { ValidateApplicantDto } from '@/modules/courses/dto/validate-applicant.dto';

@ApiTags(SWAGGER_TAGS.COURSES)
@Controller('courses')
export class CourseController {
  constructor(private readonly coursesService: CourseService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permissions(GrantModule.COURSES, GrantAction.CREATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiBearerAuth()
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

  @Post('ai-generate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permissions(GrantModule.COURSES, GrantAction.EXECUTE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({
    summary: 'Create course with AI-generated rules from descriptions',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Course created with AI-generated rules',
  })
  async createWithAi(
    @Body() createCourseAIDto: CreateCourseAIDto,
    @CurrentUser('id') userId: string,
  ) {
    const course = await this.coursesService.createWithAI(
      createCourseAIDto,
      userId,
    );
    return {
      statusCode: HttpStatus.CREATED,
      message: 'Course created successfully with AI-generated rules',
      data: course,
    };
  }

  @Get()
  @Public()
  @ApiOperation({ summary: 'Get all courses with filters' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Courses Retrieved' })
  async findAll(@Query() filterDto: FilterCourseDto, @Req() req: Request) {


    const result = await this.coursesService.findAll(filterDto);

    return {
      status: HttpStatus.OK,
      message: 'Courses retrieved successfully',
      ...result,
    };
  }

  @Get('options')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List lightweight course options for admin selectors' })
  getOptions() {
    return this.coursesService.getOptions();
  }

  @Get('statistics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permissions(GrantModule.COURSES, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiBearerAuth()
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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permissions(GrantModule.COURSES, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiBearerAuth()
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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permissions(GrantModule.COURSES, GrantAction.UPDATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiBearerAuth()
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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permissions(GrantModule.COURSES, GrantAction.DELETE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiBearerAuth()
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
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Permissions(GrantModule.COURSES, GrantAction.UPDATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiBearerAuth()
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

  // @Post(':id/validate-eligibility')
  // @Public()
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({ summary: 'Validate applicant eligibility for course' })
  // @ApiResponse({
  //   status: HttpStatus.OK,
  //   description: 'Eligibility validation result',
  // })
  // async validateEligibility(
  //   @Param('id', ParseUUIDPipe) id: string,
  //   @Body() validateDto: ValidateApplicantDto,
  // ) {
  //   const result = await this.coursesService.validateApplicantEligibility(
  //     id,
  //     validateDto.applicantData,
  //   );
  //   return {
  //     statusCode: HttpStatus.OK,
  //     message: result.isValid
  //       ? 'Applicant is eligible'
  //       : 'Applicant is not eligible',
  //     data: result,
  //   };
  // }

  // @Post(':id/calculate-index')
  // @Public()
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({ summary: 'Calculate applicant index for course' })
  // @ApiResponse({
  //   status: HttpStatus.OK,
  //   description: 'Index calculation result',
  // })
  // async calculateIndex(
  //   @Param('id', ParseUUIDPipe) id: string,
  //   @Body() validateDto: ValidateApplicantDto,
  // ) {
  //   const result = await this.coursesService.calculateApplicantIndex(
  //     id,
  //     validateDto.applicantData,
  //   );
  //   return {
  //     statusCode: HttpStatus.OK,
  //     message: 'Index calculated successfully',
  //     data: result,
  //   };
  // }
}
