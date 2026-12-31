import { Controller, Get, Header } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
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
  overview() {
    return this.dashboard.overview();
  }

  @Get('work')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Assigned verifications and counts for permitted UG work queues' })
  work(@CurrentUser('id') userId: string, @CurrentUser('staffId') staffId: string) {
    return this.dashboard.work(userId, staffId);
  }
}
