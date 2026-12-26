import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CollegeTypeService } from '@/modules/colleges/services/college-type.service';
import { CreateCollegeTypeDto, UpdateCollegeTypeDto } from '@/modules/colleges/dto/college-type.dto';

@ApiTags('Course Types')
@ApiBearerAuth()
@Controller('college-types')
export class CollegeTypeController {
  constructor(
    private readonly collegeTypeService: CollegeTypeService,
  ) {}

  /**
   * Create a new course type
   * POST /college-types
   */
  @Roles(UserRole.ADMIN)
  @Post()
  @ApiOperation({
    summary: 'Create a new course type',
    description:
      'Creates a new course type (UG - Undergraduate, PG - Postgraduate, BED - Bachelor of Education, DEPT - Department) ' +
      'that can be assigned to courses. The code must be unique and is used as a reference identifier.',
  })
  @ApiCreatedResponse({
    description: 'Course type created successfully',
    schema: {
      example: {
        id: 'uuid-string',
        code: 'UG',
        name: 'Undergraduate',
        description: 'Bachelor degree programs typically lasting 3 years',
        isActive: true,
        createdAt: '2024-11-24T10:30:00Z',
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Validation failed or duplicate code',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'College type code already exists',
  })
  create(@Body() createDto: CreateCollegeTypeDto) {
    return this.collegeTypeService.create(createDto);
  }

  /**
   * Retrieve all course types
   * GET /college-types
   */
  @Get()
  @ApiOperation({
    summary: 'Get all course types',
    description:
      'Retrieves a list of all course types (UG, PG, BED, DEPT) defined in the system, ' +
      'including both active and inactive types.',
  })
  @ApiOkResponse({
    description: 'Course types retrieved successfully',
    schema: {
      example: [
        {
          id: 'uuid-1',
          code: 'UG',
          name: 'Undergraduate',
          description: '3-year bachelor degree programs',
          isActive: true,
        },
        {
          id: 'uuid-2',
          code: 'PG',
          name: 'Postgraduate',
          description: 'Master and doctoral degree programs',
          isActive: true,
        },
        {
          id: 'uuid-3',
          code: 'BED',
          name: 'Bachelor of Education',
          description: 'Teacher education programs',
          isActive: true,
        },
        {
          id: 'uuid-4',
          code: 'DEPT',
          name: 'Department',
          description: 'Department-specific programs',
          isActive: true,
        },
      ],
    },
  })
  findAll() {
    return this.collegeTypeService.findAll();
  }

  /**
   * Retrieve a single course type by ID
   * GET /college-types/:id
   */
  @Get(':id')
  @ApiOperation({
    summary: 'Get a course type by ID',
    description: 'Fetches details of a specific course type (UG, PG, BED, or DEPT) using its unique identifier.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the course type to retrieve',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Course type retrieved successfully',
    schema: {
      example: {
        id: 'uuid-string',
        code: 'UG',
        name: 'Undergraduate',
        description: 'Bachelor degree programs typically lasting 3 years',
        isActive: true,
        createdAt: '2024-11-24T10:30:00Z',
        updatedAt: '2024-11-24T10:30:00Z',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'College type not found with the provided ID',
  })
  findOne(@Param('id') id: string) {
    return this.collegeTypeService.findOne(id);
  }

  /**
   * Update a course type
   * PATCH /college-types/:id
   */
  @Roles(UserRole.ADMIN)
  @Patch(':id')
  @ApiOperation({
    summary: 'Update a course type',
    description:
      'Updates properties of an existing course type (UG, PG, BED, DEPT). ' +
      'Only provided fields will be updated; omitted fields remain unchanged.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the course type to update',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Course type updated successfully',
    schema: {
      example: {
        id: 'uuid-string',
        code: 'UG',
        name: 'Undergraduate (Updated)',
        description: 'Updated description',
        isActive: false,
        updatedAt: '2024-11-24T11:45:00Z',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'College type not found with the provided ID',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Duplicate code when updating college type',
  })
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateCollegeTypeDto,
  ) {
    return this.collegeTypeService.update(id, updateDto);
  }

  /**
   * Delete a course type
   * DELETE /college-types/:id
   */
  @Roles(UserRole.ADMIN)
  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a course type',
    description:
      'Deletes a course type from the system. ' +
      'Note: Ensure no courses are using this type (UG, PG, BED, or DEPT) before deletion to maintain referential integrity.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID of the course type to delete',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Course type deleted successfully',
    schema: {
      example: {
        message: 'Course type deleted successfully',
        id: 'uuid-string',
      },
    },
  })
  @ApiNotFoundResponse({
    description: 'College type not found with the provided ID',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Cannot delete course type that is in use by courses',
  })
  remove(@Param('id') id: string) {
    return this.collegeTypeService.remove(id);
  }
}
