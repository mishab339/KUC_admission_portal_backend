import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { RankListGenerationService } from '../services/rank-list-generation.service';
import { SectionRankService } from '../services/section-rank.service';

@ApiTags('Section rank lists')
@ApiBearerAuth()
@Controller('section/rank-lists')
@Roles(UserRole.SECTION)
export class SectionRankController {
  constructor(
    private readonly generation: RankListGenerationService,
    private readonly ranks: SectionRankService,
  ) {}

  @Permissions(PermissionModule.RANK_LIST, PermissionAction.VIEW)
  @Get('offerings')
  @ApiOperation({ summary: 'List college and course choices for rank viewing' })
  offerings() {
    return this.ranks.offerings();
  }

  @Permissions(PermissionModule.RANK_LIST, PermissionAction.VIEW)
  @Get('queue')
  @ApiOperation({ summary: 'Monitor generation and paginated failures' })
  queue(@Query('page', new ParseIntPipe({ optional: true })) page = 1) {
    return this.generation.queueOverview(page);
  }

  @Permissions(PermissionModule.RANK_LIST, PermissionAction.VIEW)
  @Get(':id/status')
  @ApiOperation({
    summary: 'View job progress and recent runs for a college course',
  })
  async status(@Param('id', ParseUUIDPipe) id: string) {
    const { job, runs } = await this.generation.getGenerationStatus(id);
    return {
      job,
      runs: runs.map(({ id, status, totalCandidates, createdAt }) => ({
        id,
        status,
        totalCandidates,
        createdAt,
      })),
    };
  }

  @Permissions(PermissionModule.RANK_LIST, PermissionAction.VIEW)
  @Get(':id/indices')
  @ApiOperation({
    summary: 'View stored indices for eligible submitted applications',
  })
  indices(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('search') search = '',
  ) {
    return this.ranks.entries(id, page, search);
  }

  @Permissions(PermissionModule.RANK_LIST, PermissionAction.VIEW)
  @Get(':id/runs/:runId')
  @ApiOperation({
    summary: 'View saved general and category ranks for one run',
  })
  entries(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('runId', ParseUUIDPipe) runId: string,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('search') search = '',
  ) {
    return this.ranks.entries(id, page, search, runId);
  }
}
