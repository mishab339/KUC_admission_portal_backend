import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { ApiOperation } from '@nestjs/swagger';
import { UpsertSeatCapacityConfigDto } from '../dto/seat-capacity-config.dto';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';
import {
  GenerateSeatMatrixDto,
} from '@/modules/seat-matrix/dto/create-seat-matrix.dto';
import {
  PaginatedResult,
  SeatMatrixQueryDto,
} from '@/modules/seat-matrix/dto/seat-matrix-filter.dto';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatMatrixService } from '@/modules/seat-matrix/services/seat-matrix.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Controller, Put,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';

@Roles(UserRole.ADMIN)
@Controller('seat-matrix')
export class SeatMatrixController {
  constructor(private readonly seatMatrixService: SeatMatrixService) {}

  @Get('me/published')
  @Roles(UserRole.COLLEGE)
  @ApiOperation({ summary: 'View own published UG seat matrices and non-trial published round counts' })
  getPublishedCollegeMatrices(
    @CurrentUser('id') userId: string,
    @CurrentUser('college') college?: { id: string },
  ) {
    return this.seatMatrixService.getPublishedCollegeMatrices(userId, college?.id ?? '');
  }

  @Get('preview/:collegeCourseId')
  preview(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.seatMatrixService.preview(collegeCourseId, academicYear);
  }

  @Post('generate')
  create(
    @Body() dto: GenerateSeatMatrixDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.seatMatrixService.generateSeatMatrix(
      adminId,
      dto.collegeCourseId,
      dto.academicYear,
    );
  }

  @Post('college/:collegeId/bulk-generate')
  bulkGenerate(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @CurrentUser('id') adminId: string,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.seatMatrixService.generateForCollege(
      collegeId,
      adminId,
      academicYear,
    );
  }

  @Patch(':id/publish')
  @Roles(UserRole.ADMIN)
  publish(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string) {
    return this.seatMatrixService.publishSeatMatrix(id, userId);
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.SEAT_MATRIX, PermissionAction.VIEW)
  @Get('filters')
  @ApiOperation({ summary: 'List college and course filters for existing seat matrices' })
  filters() {
    return this.seatMatrixService.filters();
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.SEAT_MATRIX, PermissionAction.UPDATE)
  @Put(':id/capacity')
  @ApiOperation({ summary: 'Update capacity and recalculate an existing draft' })
  updateCapacity(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string,
    @Body() dto: UpsertSeatCapacityConfigDto, @Query('updatedAt') updatedAt: string) {
    return this.seatMatrixService.updateDraft(id, userId, dto, updatedAt);
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.SEAT_MATRIX, PermissionAction.APPROVE)
  @Patch(':id/verify')
  @ApiOperation({ summary: 'Verify a draft without publishing it' })
  verify(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string,
    @Query('updatedAt') updatedAt: string) {
    return this.seatMatrixService.reviewMatrix(id, userId, 'verify', updatedAt);
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.SEAT_MATRIX, PermissionAction.APPROVE)
  @Patch(':id/reopen')
  @ApiOperation({ summary: 'Return a verified matrix to draft for corrections' })
  reopen(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string,
    @Query('updatedAt') updatedAt: string) {
    return this.seatMatrixService.reviewMatrix(id, userId, 'reopen', updatedAt);
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.SEAT_MATRIX, PermissionAction.VIEW)
  @Get()
  findAll(
    @Query() queryDto: SeatMatrixQueryDto,
  ): Promise<PaginatedResult<SeatMatrix>> {
    return this.seatMatrixService.findAll(queryDto);
  }

  @Get(':collegeCourseId')
  findOneByCourse(@Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string) {
    return this.seatMatrixService.findOneByCourse(collegeCourseId);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.seatMatrixService.remove(id);
  }
}
