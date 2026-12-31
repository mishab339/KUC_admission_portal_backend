import { Controller, Get, Param, ParseIntPipe, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CollegeRankService } from '../services/college-rank.service';

@ApiTags('College rank lists')
@ApiBearerAuth()
@Controller('college/rank-lists')
@Roles(UserRole.COLLEGE)
export class CollegeRankController {
  constructor(private readonly ranks: CollegeRankService) {}

  @Get(':collegeCourseId')
  @ApiOperation({ summary: 'View approved UG rankings for a programme at the signed-in college' })
  entries(
    @CurrentUser('id') userId: string,
    @CurrentUser('college') college: { id: string },
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('search') search = '',
  ) {
    return this.ranks.entries(userId, college?.id, collegeCourseId, page, search);
  }
}
