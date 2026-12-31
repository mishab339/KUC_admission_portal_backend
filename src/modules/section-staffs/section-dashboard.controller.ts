import { Controller, Get, Header, ParseBoolPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SectionDashboardService } from './section-dashboard.service';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';

@ApiTags('Section dashboard')
@ApiBearerAuth()
@Roles(UserRole.SECTION)
@Controller('section/dashboard')
export class SectionDashboardController {
  constructor(private readonly dashboard: SectionDashboardService) {}

  @Get('overview')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'UG totals for active section staff, without individual records' })
  @ApiQuery({ name: 'refresh', required: false, type: Boolean })
  overview(@Query('refresh', new ParseBoolPipe({ optional: true })) refresh = false) {
    return this.dashboard.overview(refresh);
  }

  @Get('work')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Assigned verifications and counts for permitted UG work queues' })
  @ApiQuery({ name: 'refresh', required: false, type: Boolean })
  work(
    @CurrentUser('id') userId: string,
    @CurrentUser('staffId') staffId: string,
    @Query('refresh', new ParseBoolPipe({ optional: true })) refresh = false,
  ) {
    return this.dashboard.work(userId, staffId, refresh);
  }
}
