import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule as GrantModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction as GrantAction } from '@/modules/section-staffs/enum/permission-action.enum';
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

@ApiParam({
  name: 'roundId',
  format: 'uuid',
  description: 'Spot admission round UUID',
})
@ApiTags('Spot admission')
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
@Controller('spot-admission/:roundId')
export class SpotAdmissionController {
  constructor(private readonly spotAdmissionService: SpotAdmissionService) {}
  @Roles(UserRole.COLLEGE)
  @ApiOperation({
    summary: 'Mark or correct attendance during the spot window',
    description: 'Access for COLLEGE.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    format: 'uuid',
    description: 'college Course Id UUID',
  })
  @ApiParam({
    name: 'applicationId',
    format: 'uuid',
    description: 'application Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Mark or correct attendance during the spot window',
    content: {
      'application/json': {
        example: {
          roundId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          present: true,
          rank: 1,
        },
      },
    },
  })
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
  @ApiOperation({
    summary: 'View eligible attendees in merit order',
    description: 'Access for COLLEGE.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    format: 'uuid',
    description: 'college Course Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'View eligible attendees in merit order',
    content: {
      'application/json': {
        example: {
          candidates: [{ applicationNumber: '12345', rank: 1 }],
          confirmed: false,
          ineligibleCount: 0,
        },
      },
    },
  })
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
  @ApiOperation({
    summary:
      'Confirm the entire college course merit list after attendance closes',
    description: 'Access for COLLEGE.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    format: 'uuid',
    description: 'college Course Id UUID',
  })
  @ApiResponse({
    status: 200,
    description:
      'Confirm the entire college course merit list after attendance closes',
    content: {
      'application/json': {
        example: {
          candidates: [{ applicationNumber: '12345', rank: 1 }],
          confirmed: true,
          ineligibleCount: 0,
        },
      },
    },
  })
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
  @ApiOperation({
    summary: 'Publish attendance dates for a prepared spot round',
    description: 'Access for ADMIN.',
  })
  @ApiResponse({
    status: 200,
    description: 'Publish attendance dates for a prepared spot round',
    content: {
      'application/json': {
        example: {
          roundId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          startsAt: '2026-08-12T09:00:00+05:30',
          endsAt: '2026-08-12T12:00:00+05:30',
        },
      },
    },
  })
  @Put('window')
  publishWindow(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Body() dates: SpotAdmissionWindowDto,
  ) {
    return this.spotAdmissionService.publishWindow(roundId, dates);
  }
  @Permissions(GrantModule.ALLOTMENT, GrantAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.APPLICANT, UserRole.COLLEGE, UserRole.SECTION)
  @ApiOperation({
    summary: 'List published spot vacancies while attendance is open',
    description: 'Access for ADMIN, APPLICANT, COLLEGE, SECTION.',
  })
  @ApiResponse({
    status: 200,
    description: 'List published spot vacancies while attendance is open',
    content: {
      'application/json': {
        example: {
          roundId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          vacancies: [
            {
              collegeCourseId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
              generalAvailable: 3,
            },
          ],
        },
      },
    },
  })
  @Get('vacancies')
  vacancies(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.spotAdmissionService.vacancies(roundId);
  }
}
