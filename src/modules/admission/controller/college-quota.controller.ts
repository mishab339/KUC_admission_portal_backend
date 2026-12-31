import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CollegeQuota } from '../entities/college-quota-list.entity';
import { CollegeSelectionDto } from '../dto/college-quota.dto';
import { CollegeQuotaService } from '../services/college-quota.service';

@ApiTags('College quota admissions')
@ApiBearerAuth('JWT-auth')
@Controller('admission/college-quotas')
export class CollegeQuotaController {
  constructor(private readonly service: CollegeQuotaService) {}

  @Roles(UserRole.COLLEGE)
  @Post(':collegeCourseId/:quota/list')
  @ApiParam({ name: 'quota', enum: CollegeQuota })
  @ApiOperation({
    summary:
      'Record the college selection list from submitted printouts. Replacing a sports list restarts the notice period.',
  })
  publish(
    @Param('collegeCourseId', ParseUUIDPipe) course: string,
    @Param('quota', new ParseEnumPipe(CollegeQuota)) quota: CollegeQuota,
    @CurrentUser('id') userId: string,
    @Body() dto: CollegeSelectionDto,
  ) {
    return this.service.publish(course, quota, userId, dto);
  }

  @Roles(UserRole.COLLEGE)
  @Get(':collegeCourseId/:quota/list')
  @ApiParam({ name: 'quota', enum: CollegeQuota })
  @ApiOperation({ summary: 'View the college selection and waiting order' })
  read(
    @Param('collegeCourseId', ParseUUIDPipe) course: string,
    @Param('quota', new ParseEnumPipe(CollegeQuota)) quota: CollegeQuota,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.read(course, quota, userId);
  }

  @Roles(UserRole.COLLEGE)
  @Post(':collegeCourseId/sports/finalize')
  @ApiOperation({
    summary: 'Finalize the sports list after the three-day objection period',
  })
  finalize(
    @Param('collegeCourseId', ParseUUIDPipe) course: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.read(course, CollegeQuota.SPORTS, userId, true);
  }

  @Roles(UserRole.COLLEGE)
  @Get(':collegeCourseId/:quota/rounds')
  @Header('Cache-Control', 'private, no-store')
  @ApiParam({ name: 'quota', enum: CollegeQuota })
  @ApiOperation({ summary: 'Available college quota windows, seats and waiting candidates' })
  offerRounds(
    @Param('collegeCourseId', ParseUUIDPipe) course: string,
    @Param('quota', new ParseEnumPipe(CollegeQuota)) quota: CollegeQuota,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.offerRounds(course, quota, userId);
  }

  @Roles(UserRole.COLLEGE)
  @Post(':collegeCourseId/:quota/rounds/:roundId/offer/:applicationId')
  @ApiParam({ name: 'quota', enum: CollegeQuota })
  @ApiOperation({
    summary:
      'Reserve a college seat for document verification and applicant confirmation',
  })
  offer(
    @Param('collegeCourseId', ParseUUIDPipe) course: string,
    @Param('quota', new ParseEnumPipe(CollegeQuota)) quota: CollegeQuota,
    @CurrentUser('id') userId: string,
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    return this.service.offer(course, quota, userId, roundId, applicationId);
  }

  @Roles(UserRole.APPLICANT)
  @Get('applications/:applicationId')
  @ApiOperation({ summary: 'View my college quota selections and ranks' })
  mine(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.studentLists(userId, applicationId);
  }

  @Roles(UserRole.APPLICANT)
  @Post('applications/:applicationId/decline/:listId')
  @ApiOperation({
    summary: 'Decline a pending college selection before a seat is issued',
  })
  decline(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @Param('listId', ParseUUIDPipe) listId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.decline(userId, applicationId, listId);
  }
}
