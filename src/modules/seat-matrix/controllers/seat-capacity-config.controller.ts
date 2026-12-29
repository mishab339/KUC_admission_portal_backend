import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { Roles } from '@/common/decorators/roles.decorator';
import {
  BulkSeatCapacityConfigDto,
  UpsertSeatCapacityConfigDto,
} from '@/modules/seat-matrix/dto/seat-capacity-config.dto';
import { SeatCapacityConfigService } from '@/modules/seat-matrix/services/seat-capacity-config.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

@ApiTags('Seat Capacity Configs')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Unauthorized - Invalid or missing token',
})
@ApiForbiddenResponse({ description: 'Forbidden - Insufficient permissions' })
@Controller('seat-capacity-configs')
@Roles(UserRole.ADMIN)
export class SeatCapacityConfigController {
  constructor(
    private readonly seatCapacityConfigService: SeatCapacityConfigService,
  ) {}

  @ApiOperation({
    summary: 'Upsert seat capacity configuration for a college course',
    description:
      'Creates or updates the maximum classroom capacity and quota eligibility flags for a single college course.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    type: 'string',
    format: 'uuid',
    description: 'Unique identifier (UUID) of the college course',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({ type: UpsertSeatCapacityConfigDto })
  @ApiOkResponse({
    description: 'Seat capacity configuration successfully created or updated',
  })
  @ApiBadRequestResponse({
    description: 'Invalid UUID format or validation error in request payload',
  })
  @ApiNotFoundResponse({
    description: 'College course not found',
  })
  @Put(':collegeCourseId')
  upsert(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Body() dto: UpsertSeatCapacityConfigDto,
  ) {
    return this.seatCapacityConfigService.upsert(collegeCourseId, dto);
  }

  @ApiOperation({
    summary: 'Bulk upsert seat capacity configurations for a college',
    description:
      'Applies extra capacity buffer and quota toggles across all active courses in the specified college.',
  })
  @ApiBody({ type: BulkSeatCapacityConfigDto })
  @ApiCreatedResponse({
    description: 'Bulk seat capacity configurations successfully applied',
  })
  @ApiBadRequestResponse({
    description: 'Validation error in request payload',
  })
  @ApiNotFoundResponse({
    description: 'Target college not found',
  })
  @Post('college/bulk/:collegeId')
  bulkUpsertForCollege(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @Body() dto: BulkSeatCapacityConfigDto,
  ) {
    return this.seatCapacityConfigService.bulkUpsertForCollege(collegeId,dto);
  }

  @ApiOperation({
    summary: 'Get seat capacity configuration by college course',
    description:
      'Retrieves the seat capacity and quota configuration for a specific college course.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    type: 'string',
    format: 'uuid',
    description: 'Unique identifier (UUID) of the college course',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiOkResponse({
    description: 'Seat capacity configuration retrieved successfully',
  })
  @ApiBadRequestResponse({
    description: 'Invalid collegeCourseId UUID format',
  })
  @ApiNotFoundResponse({
    description: 'Seat capacity configuration not found for the given course',
  })
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.SEAT_MATRIX, PermissionAction.VIEW)
  @Get('course/:collegeCourseId')
  findByCollegeCourse(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
  ) {
    return this.seatCapacityConfigService.findByCollegeCourse(
      collegeCourseId,
    );
  }

  @ApiOperation({
    summary: 'List all seat capacity configurations for a college',
    description:
      'Returns all course-level seat capacity configurations belonging to a specific college.',
  })
  @ApiParam({
    name: 'collegeId',
    type: 'string',
    format: 'uuid',
    description: 'Unique identifier (UUID) of the college',
    example: '660e8400-e29b-41d4-a716-446655440111',
  })
  @ApiOkResponse({
    description: 'List of seat capacity configurations retrieved successfully',
  })
  @ApiBadRequestResponse({
    description: 'Invalid collegeId UUID format',
  })
  @ApiNotFoundResponse({
    description: 'College not found',
  })
  @Get('college/:collegeId')
  findAllByCollege(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
  ) {
    return this.seatCapacityConfigService.findAllByCollege(
      collegeId,
    );
  }
}
