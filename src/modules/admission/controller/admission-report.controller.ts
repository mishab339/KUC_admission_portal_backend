import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiParam,
} from '@nestjs/swagger';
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
  CollegeAdmittedListDto,
  CollegeCertificateListDto,
  CollegeTransferListDto,
  CollegeExitListDto,
  AdmissionSummaryDto,
  AdmissionSummaryPageDto,
  StudentReportDto,
  AllotmentReportDto,
  WithdrawalReportDto,
  ReportScopeDto,
  ReportPageDto,
} from '../dto/admission-report.dto';

@ApiTags('University reports')
@ApiBearerAuth('JWT-auth')
@ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
@ApiForbiddenResponse({
  description: 'Insufficient permission or record outside your scope',
})
@ApiBadRequestResponse({
  description: 'Invalid input or action not allowed in the current state',
})
@ApiNotFoundResponse({ description: 'Requested record not found' })
@ApiConflictResponse({
  description: 'Record or workflow state changed. Refresh before retrying.',
})
@Controller('admission/reports')
@Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.COLLEGE)
@Permissions(PermissionModule.REPORTS, PermissionAction.VIEW)
export class AdmissionReportController {
  constructor(private readonly reports: AdmissionReportService) {}

  @Get('college-certificates')
  @Roles(UserRole.COLLEGE)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List college UG admissions and their TC and CC requests' })
  collegeCertificates(
    @CurrentUser() viewer: ReportViewer,
    @CurrentUser('college') college: { id: string },
    @Query() filters: CollegeCertificateListDto,
  ) {
    return this.reports.collegeCertificates(viewer, college?.id, filters);
  }

  @Get('college-exits')
  @Roles(UserRole.COLLEGE)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List UG withdrawal requests or cancelled admissions for this college' })
  collegeExits(
    @CurrentUser() viewer: ReportViewer,
    @CurrentUser('college') college: { id: string },
    @Query() filters: CollegeExitListDto,
  ) {
    return this.reports.collegeExits(viewer, college?.id, filters);
  }

  @Get('college-transfers')
  @Roles(UserRole.COLLEGE)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Released temporary admissions after published UG upgrades at the signed-in college' })
  collegeTransfers(
    @CurrentUser() viewer: ReportViewer,
    @CurrentUser('college') college: { id: string },
    @Query() filters: CollegeTransferListDto,
  ) {
    return this.reports.collegeTransfers(viewer, college?.id, filters);
  }

  @Get('college-admitted')
  @Roles(UserRole.COLLEGE)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Current UG admissions and account-level fee status for the signed-in college' })
  collegeAdmitted(
    @CurrentUser() viewer: ReportViewer,
    @CurrentUser('college') college: { id: string },
    @Query() filters: CollegeAdmittedListDto,
  ) {
    return this.reports.collegeAdmitted(viewer, college?.id, filters);
  }

  @Roles(UserRole.ADMIN)
  @Get('college-statistics')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'UG applications by college and current admissions by course',
  })
  collegeStatistics(@CurrentUser() viewer: ReportViewer) {
    return this.reports.collegeStatistics(viewer);
  }

  @Roles(UserRole.ADMIN)
  @Get('student-filters')
  @ApiOperation({
    summary: 'Available student category, gender and quota filters',
  })
  studentFilters() {
    return this.reports.studentReportFilters();
  }

  @Roles(UserRole.ADMIN)
  @Get('student-applications')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary:
      'One row per UG application, with the stored index for a single matching preference',
  })
  studentApplications(
    @CurrentUser() viewer: ReportViewer,
    @Query() filters: StudentReportDto,
  ) {
    return this.reports.studentReport(viewer, filters);
  }

  @Get('monitoring-filters')
  @Header('Cache-Control', 'private, no-store')
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({
    summary: 'College, programme and quota filters for UG monitoring',
    description: 'Section staff require reports.view.',
  })
  monitoringFilters(@CurrentUser() viewer: ReportViewer) {
    return this.reports.monitoringFilters(viewer);
  }

  @Get('withdrawals')
  @Header('Cache-Control', 'private, no-store')
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({
    summary:
      'Page through UG withdrawal requests, including previous decisions',
    description: 'Section staff require reports.view. TC and CC statuses are separate.',
  })
  withdrawals(
    @CurrentUser() viewer: ReportViewer,
    @Query() filters: WithdrawalReportDto,
  ) {
    return this.reports.withdrawals(viewer, filters);
  }

  @ApiOperation({
    summary: 'Count UG applications by status and payment',
    description:
      'Access for ADMIN, SECTION, COLLEGE. Section staff need reports.view. College accounts can only access their own records.',
  })
  @ApiResponse({
    status: 200,
    description: 'Count UG applications by status and payment',
    content: {
      'application/json': {
        example: {
          total: 10,
          paid: 8,
          unpaid: 2,
          byStatus: { SUBMITTED: 8, DRAFT: 2 },
        },
      },
    },
  })
  @Get('applications')
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  applications() {
    return this.reports.applications();
  }

  @ApiOperation({
    summary: 'Count current admissions and pending withdrawals',
    description:
      'Access for ADMIN, SECTION, COLLEGE. Section staff need reports.view. College accounts can only access their own records.',
  })
  @ApiResponse({
    status: 200,
    description: 'Count current admissions and pending withdrawals',
    content: {
      'application/json': {
        example: {
          admitted: 8,
          pendingWithdrawals: 1,
          byStatus: { PERMANENT_ADMITTED: 6, TEMPORARY_ADMITTED: 2 },
        },
      },
    },
  })
  @Get('overview')
  overview(
    @CurrentUser() viewer: ReportViewer,
    @Query() scope: ReportScopeDto,
  ) {
    return this.reports.overview(viewer, scope);
  }

  @ApiOperation({
    summary: 'Break down rounds by quota and status',
    description:
      'Access for ADMIN, SECTION, COLLEGE. Section staff need reports.view. College accounts can only access their own records. Retained seats can appear in multiple rounds.',
  })
  @ApiResponse({
    status: 200,
    description: 'Break down rounds by quota and status',
    content: {
      'application/json': {
        example: [
          {
            roundId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
            roundNumber: 1,
            quota: 'SC',
            status: 'ALLOTTED',
            total: 3,
          },
        ],
      },
    },
  })
  @Get('rounds')
  rounds(@CurrentUser() viewer: ReportViewer, @Query() scope: ReportScopeDto) {
    return this.reports.rounds(viewer, scope);
  }

  @ApiOperation({
    summary: 'List the latest non-trial allotment per application',
    description:
      'Access for ADMIN, SECTION, COLLEGE. Section staff need reports.view. College accounts can only access their own records.',
  })
  @ApiResponse({
    status: 200,
    description: 'List the latest non-trial allotment per application',
    content: {
      'application/json': {
        example: {
          page: 1,
          pageSize: 50,
          total: 1,
          items: [
            {
              applicationNumber: '12345',
              admissionNumber: 'UG-12345',
              status: 'PERMANENT_ADMITTED',
              admissionStatus: 'ACTIVE',
            },
          ],
        },
      },
    },
  })
  @Get('students')
  @Header('Cache-Control', 'private, no-store')
  students(
    @CurrentUser() viewer: ReportViewer,
    @Query() filters: AllotmentReportDto,
  ) {
    return this.reports.students(viewer, filters);
  }

  @ApiOperation({
    summary: 'View available and occupied seats by quota',
    description:
      'Access for ADMIN, SECTION, COLLEGE. Section staff need reports.view. College accounts can only access their own records.',
  })
  @ApiParam({ name: 'roundId', format: 'uuid', description: 'round Id UUID' })
  @ApiResponse({
    status: 200,
    description: 'View available and occupied seats by quota',
    content: {
      'application/json': {
        example: {
          roundId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          page: 1,
          pageSize: 50,
          total: 1,
          admissionsClosed: true,
          openForAllotment: 0,
          withdrawalsAfterClosure: 1,
          capAvailable: 2,
          physicalAvailable: 2,
          items: [
            {
              collegeCourseId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
              generalAvailable: 2,
              generalAllotted: 20,
            },
          ],
        },
      },
    },
  })
  @Get('rounds/:roundId/vacancies')
  vacancies(
    @CurrentUser() viewer: ReportViewer,
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Query() filters: ReportPageDto,
  ) {
    return this.reports.vacancies(viewer, roundId, filters);
  }

  @Get('summary/page')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Page through grouped UG admission counts' })
  summaryPage(@CurrentUser() viewer: ReportViewer, @Query() filters: AdmissionSummaryPageDto) {
    return this.reports.summaryPage(viewer, filters);
  }

  @Get('rounds/page')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Page through non-trial round results and list available vacancy rounds' })
  roundsPage(@CurrentUser() viewer: ReportViewer, @Query() filters: ReportPageDto) {
    return this.reports.roundsPage(viewer, filters);
  }

  @Get('summary')
  @ApiOperation({
    summary: 'Group UG admissions by college, course or both',
    description:
      'Uses admission records for admissions and exits, and the latest non-trial seat for outstanding offers. Admitted includes permanent and temporary students. Pending withdrawals are counted within admissions until approved. Colleges see their own data only.',
  })
  @ApiResponse({
    status: 200,
    description: 'Column names and grouped counts including zero admissions.',
  })
  @Header('Cache-Control', 'private, no-store')
  admissionSummary(
    @CurrentUser() viewer: ReportViewer,
    @Query() filters: AdmissionSummaryDto,
  ) {
    return this.reports.admissionSummary(viewer, filters);
  }

  @Get('summary.csv')
  @Permissions(PermissionModule.REPORTS, PermissionAction.EXPORT)
  @ApiOperation({
    summary:
      'Download the grouped UG admission summary. Section staff need reports.view and reports.export.',
  })
  @ApiResponse({
    status: 200,
    content: { 'text/csv': { schema: { type: 'string', format: 'binary' } } },
  })
  @Header('Cache-Control', 'private, no-store')
  async admissionSummaryCsv(
    @CurrentUser() viewer: ReportViewer,
    @Query() filters: AdmissionSummaryDto,
  ) {
    const file = await this.reports.admissionSummaryCsv(viewer, filters);
    return new StreamableFile(file, {
      type: 'text/csv; charset=utf-8',
      disposition: 'attachment; filename="ug-admission-summary.csv"',
    });
  }

  @Get('final')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'View the paginated UG final admission register',
    description: 'Same scope and reporting checks as final.csv. Pending withdrawals remain until approved.',
  })
  finalRegister(@CurrentUser() viewer: ReportViewer, @Query() filters: ReportPageDto) {
    return this.reports.finalRegister(viewer, filters);
  }

  @ApiOperation({
    summary: 'Export final permanent admissions',
    description:
      'Access for ADMIN, SECTION, COLLEGE. Section staff need reports.view and reports.export. College accounts can only access their own records. Close reporting and resolve outstanding offers, and temporary seats before export. Pending withdrawals remain listed until approval.',
  })
  @ApiResponse({
    status: 200,
    description: 'Export final permanent admissions',
    content: { 'text/csv': { schema: { type: 'string', format: 'binary' } } },
  })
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
