import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  AdmissionReportService,
  type ReportViewer,
} from '../services/admission-report.service';
import {
  AllotmentReportDto,
  ReportScopeDto,
  ReportPageDto,
} from '../dto/admission-report.dto';

@Controller('admission/reports')
@Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.COLLEGE)
@Permissions(PermissionModule.REPORTS, PermissionAction.VIEW)
export class AdmissionReportController {
  constructor(private readonly reports: AdmissionReportService) {}

  @Get('applications')
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  applications() {
    return this.reports.applications();
  }

  @Get('overview')
  overview(
    @CurrentUser() viewer: ReportViewer,
    @Query() scope: ReportScopeDto,
  ) {
    return this.reports.overview(viewer, scope);
  }

  @Get('rounds')
  rounds(@CurrentUser() viewer: ReportViewer, @Query() scope: ReportScopeDto) {
    return this.reports.rounds(viewer, scope);
  }

  @Get('students')
  @Header('Cache-Control', 'private, no-store')
  students(
    @CurrentUser() viewer: ReportViewer,
    @Query() filters: AllotmentReportDto,
  ) {
    return this.reports.students(viewer, filters);
  }

  @Get('rounds/:roundId/vacancies')
  vacancies(
    @CurrentUser() viewer: ReportViewer,
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Query() filters: ReportPageDto,
  ) {
    return this.reports.vacancies(viewer, roundId, filters);
  }

  @Get('final.csv')
  @Permissions(PermissionModule.REPORTS, PermissionAction.EXPORT)
  @Header('Cache-Control', 'private, no-store')
  async finalList(
    @CurrentUser() viewer: ReportViewer,
    @Query() scope: ReportScopeDto,
  ) {
    const file = await this.reports.finalList(viewer, scope);
    return new StreamableFile(file, {
      type: 'text/csv; charset=utf-8',
      disposition: 'attachment; filename="ug-final-admissions.csv"',
    });
  }
}
