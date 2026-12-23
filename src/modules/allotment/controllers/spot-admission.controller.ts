import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { SpotAdmissionWindowDto } from '../dto/spot-admission.dto';
import { SpotAdmissionService } from '../services/spot-admission.service';

import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { SpotAttendanceDto } from '../dto/spot-admission.dto';

@Controller('spot-admission/:roundId')
export class SpotAdmissionController {
  constructor(private readonly spotAdmissionService: SpotAdmissionService) {}
  @Roles(UserRole.COLLEGE)
  @Put('courses/:collegeCourseId/attendance/:applicationId')
  markAttendance(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
    @Body() attendance: SpotAttendanceDto,
  ) {
    return this.spotAdmissionService.markAttendance(
      roundId,
      collegeCourseId,
      applicationId,
      userId,
      attendance.present,
    );
  }
  @Roles(UserRole.COLLEGE)
  @Get('courses/:collegeCourseId/merit-list')
  meritList(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.spotAdmissionService.collegeMeritList(
      roundId,
      collegeCourseId,
      userId,
      false,
    );
  }
  @Roles(UserRole.COLLEGE)
  @Put('courses/:collegeCourseId/confirm')
  confirmMeritList(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.spotAdmissionService.collegeMeritList(
      roundId,
      collegeCourseId,
      userId,
      true,
    );
  }
  @Roles(UserRole.ADMIN)
  @Put('window')
  publishWindow(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Body() dates: SpotAdmissionWindowDto,
  ) {
    return this.spotAdmissionService.publishWindow(roundId, dates);
  }
  @Roles(UserRole.ADMIN, UserRole.APPLICANT, UserRole.COLLEGE, UserRole.SECTION)
  @Get('vacancies')
  vacancies(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.spotAdmissionService.vacancies(roundId);
  }
}
