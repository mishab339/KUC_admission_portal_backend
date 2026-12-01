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
  Query,
} from '@nestjs/common';

@Controller('seat-capacity-configs')
@Roles(UserRole.ADMIN)
export class SeatCapacityConfigController {
  constructor(
    private readonly seatCapacityConfigService: SeatCapacityConfigService,
  ) {}

  /**
   * Create or update capacity config for a single college course.
   */
  @Put()
  upsert(@Body() dto: UpsertSeatCapacityConfigDto) {
    return this.seatCapacityConfigService.upsert(dto);
  }

  /**
   * Bulk configure capacity and quota toggles for all active courses in a college.
   */
  @Post('college/bulk')
  bulkUpsertForCollege(@Body() dto: BulkSeatCapacityConfigDto) {
    return this.seatCapacityConfigService.bulkUpsertForCollege(dto);
  }

  /**
   * Get capacity config for a specific college course.
   */
  @Get('course/:collegeCourseId')
  findByCollegeCourse(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.seatCapacityConfigService.findByCollegeCourse(
      collegeCourseId,
      academicYear,
    );
  }

  /**
   * List all course capacity configs for a college.
   */
  @Get('college/:collegeId')
  findAllByCollege(
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.seatCapacityConfigService.findAllByCollege(
      collegeId,
      academicYear,
    );
  }
}