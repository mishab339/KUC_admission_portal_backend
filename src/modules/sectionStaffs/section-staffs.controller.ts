import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SectionStaffServices } from './section-staffs.service';
import { CreateSectionStaffDto } from './dto/create-section-staff.dto';
import { SectionStaff } from './entities/section-staff.entity';
import { SectionStaffFilterDto } from './dto/section-staff-filter.dto';
import { UpdateSectionStaffDto } from './dto/update-section-staff.dto';

@ApiTags('Section Staff Managements')
@Controller('section-staff')
export class SectionStaffController {
  constructor(private readonly sectionStaffServices: SectionStaffServices) {}

  // ==================== ADMIN ENDPOINTS ====================
  @Post()
  @ApiOperation({ summary: 'Create section staff (Admin only)' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Staff created' })
  async create(@Body() createDto: CreateSectionStaffDto) {
    const adminId = '1';
    const result = await this.sectionStaffServices.create(createDto, adminId);

    return {
      status: HttpStatus.CREATED,
      message: 'Section staff created successfully, Activation Email sent.',
      data: {
        staff: result.staff,
        temporaryPassword: result.temporaryPassword,
      },
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get all section staff' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Staff list retrieved' })
  async findAll(@Query() filters?: any) {
    console.log(filters);
    const staff = await this.sectionStaffServices.findAll(filters);
    return {
      statusCode: HttpStatus.OK,
      message: 'Staff list retrieved successfully',
      data: staff,
    };
  }

  @Get('statistics')
  @ApiOperation({ summary: 'Get section staff statistics' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Statistics retrieved' })
  async getStatistics() {
    const stats = await this.sectionStaffServices.getStatistics();
    return {
      statusCode: HttpStatus.OK,
      message: 'Statistics retrieved successfully',
      data: stats,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get section staff by ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'staff retrieved' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const staff = await this.sectionStaffServices.findOne(id);

    return {
      statusCode: HttpStatus.OK,
      message: 'Staff retrieved successfully',
      data: staff,
    };
  }
  @Patch(':id')
  @ApiOperation({ summary: 'Update section staff' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Staff updated' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateSectionStaffDto,
  ) {
    const staff = await this.sectionStaffServices.update(id, updateDto);
    return {
      statusCode: HttpStatus.OK,
      message: 'Staff updated successfully',
      data: staff,
    };
  }
}
