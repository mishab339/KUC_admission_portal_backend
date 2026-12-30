import { Controller, Get, Header, ParseIntPipe, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { GetAllotmentsQueryDto } from '../dto/get-allotment-query.dto';
import { AllotmentClaudeService } from '../services/allotemnt.claude.service';
import { AllotmentRoundService } from '../services/allotment-round.service';

@ApiTags('Section allotment')
@ApiBearerAuth()
@Controller('section/allotment')
@Roles(UserRole.SECTION)
export class SectionAllotmentController {
  constructor(
    private readonly rounds: AllotmentRoundService,
    private readonly allotments: AllotmentClaudeService,
  ) {}

  @Get('published')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read published UG seat results without applicant profiles or internal status' })
  published(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('search') search = '',
  ) {
    return this.allotments.publishedResults(page, search);
  }

  @Get('monitor')
  @Permissions(PermissionModule.ALLOTMENT, PermissionAction.VIEW)
  @ApiOperation({
    summary: 'Monitor allotment rounds, jobs and reporting schedules',
  })
  monitor() {
    return this.rounds.monitor();
  }

  @Get(':roundId/stats')
  @Permissions(PermissionModule.ALLOTMENT, PermissionAction.VIEW)
  @ApiOperation({ summary: 'Count allotments by status for a round' })
  stats(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.allotments.getAllotmentStats(roundId);
  }

  @Get(':roundId/filters')
  @Permissions(PermissionModule.ALLOTMENT, PermissionAction.VIEW)
  @ApiOperation({ summary: 'List programmes and quotas in this round' })
  filters(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.allotments.resultFilters(roundId);
  }

  @Get(':roundId/results')
  @Permissions(PermissionModule.ALLOTMENT, PermissionAction.VIEW)
  @ApiOperation({ summary: 'View a page of allotment results' })
  async results(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Query() filters: GetAllotmentsQueryDto,
  ) {
    const { total, data } = await this.allotments.getAllotments(
      roundId,
      filters,
    );
    return {
      total,
      data: data.map((seat) => ({
        id: seat.id,
        applicationNumber: seat.application?.applicationNumber,
        studentName: seat.application?.applicantProfile?.fullName,
        collegeName: seat.collegeCourse?.college?.collegeName,
        courseName: seat.collegeCourse?.course?.courseName,
        indexMark: seat.indexMark,
        quota: seat.allottedQuota,
        preference: seat.allottedPreferenceNumber,
        status: seat.status,
        isTrial: seat.isTrial,
      })),
    };
  }
}
