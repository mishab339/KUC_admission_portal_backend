import { Controller, Get, Header, Param, ParseIntPipe, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CollegeAllotmentService } from '../services/college-allotment.service';

@ApiTags('College allotments')
@ApiBearerAuth()
@Controller('college/allotments')
@Roles(UserRole.COLLEGE)
export class CollegeAllotmentController {
  constructor(private readonly allotments: CollegeAllotmentService) {}

  @Get(':allotmentId/profile')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'View the allotted UG applicant and required admission documents' })
  profile(
    @CurrentUser('id') userId: string,
    @CurrentUser('college') college: { id: string },
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
  ) {
    return this.allotments.profile(userId, college?.id, allotmentId);
  }

  @Get('rounds')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Published UG rounds with allotments at this college' })
  rounds(@CurrentUser('id') userId: string, @CurrentUser('college') college: { id: string }) {
    return this.allotments.rounds(userId, college?.id);
  }

  @Get('rounds/:roundId/programmes/:collegeCourseId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Search college allotments by application number in a published UG round' })
  students(
    @CurrentUser('id') userId: string,
    @CurrentUser('college') college: { id: string },
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('search') search = '',
    @Query('stage') stage = '',
  ) {
    return this.allotments.students(userId, college?.id, roundId, collegeCourseId, page, search, stage);
  }
}
