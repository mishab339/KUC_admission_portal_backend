import { Controller, Get, Header, Param, ParseIntPipe, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { SectionDefectMemoService } from '../services/section-defect-memo.service';

@ApiTags('Section defect memos')
@ApiBearerAuth('JWT-auth')
@Roles(UserRole.SECTION)
@Permissions(PermissionModule.DOCUMENTS, PermissionAction.VIEW)
@Controller('section/defect-memos')
export class SectionDefectMemoController {
  constructor(private readonly memos: SectionDefectMemoService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List UG defect memos or student reconsideration requests' })
  list(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('view') view = 'memos',
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('college') college?: string,
    @Query('course') course?: string,
  ) {
    return this.memos.list(page, view, search, status, college, course);
  }

  @Get('filters')
  @ApiOperation({ summary: 'List colleges and courses appearing in UG defect memos' })
  filters() {
    return this.memos.filters();
  }

  @Get(':memoId/items/:itemId/replacement')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'View the replacement submitted for this defect item' })
  replacement(@Param('memoId', ParseUUIDPipe) memoId: string, @Param('itemId', ParseUUIDPipe) itemId: string) {
    return this.memos.replacement(memoId, itemId);
  }
}
