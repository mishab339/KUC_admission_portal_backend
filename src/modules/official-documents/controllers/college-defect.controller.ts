import { Body, Controller, Get, Header, Param, ParseIntPipe, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsString, Matches, MaxLength } from 'class-validator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { DefectCategory } from '../entities/defect-memo.entity';
import { DefectMemoService } from '../services/defect-memo.service';
import { SectionDefectMemoService } from '../services/section-defect-memo.service';
import type { AuthActor } from '../services/allotment-memo.service';

class CollegeDefectDto {
  @ApiProperty()
  @IsString()
  @Matches(/^[A-Z_]+$/)
  documentCode!: string;

  @ApiProperty({ enum: DefectCategory })
  @IsEnum(DefectCategory)
  defectCategory!: DefectCategory;

  @ApiProperty()
  @IsString()
  @Matches(/\S/)
  @MaxLength(750)
  reason!: string;

  @ApiProperty()
  @IsDateString()
  dueDate!: string;
}

@ApiTags('College defect memos')
@ApiBearerAuth()
@Roles(UserRole.COLLEGE)
@Controller('college/defect-memos')
export class CollegeDefectController {
  constructor(
    private readonly memos: DefectMemoService,
    private readonly records: SectionDefectMemoService,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List this college UG defect memos and reconsideration requests' })
  async list(
    @CurrentUser('id') userId: string,
    @CurrentUser('college') college: { id: string },
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('search') search = '',
    @Query('view') view = 'memos',
    @Query('programme') programme = '',
  ) {
    const result = await this.records.list(page, view, search, '', '', '', { userId, collegeId: college?.id, programme });
    return {
      total: result.total,
      pageSize: result.pageSize,
      items: result.items.map(row => ({
        applicationNumber: row.applicationNumber, name: row.name, course: row.course,
        requestedAt: row.requestedAt, allotmentId: row.allotmentId,
        memo: row.memo && {
          id: row.memo.id, number: row.memo.memoNumber, status: row.memo.status,
          dueDate: row.memo.dueDate, issuedAt: row.memo.issuedAt,
          canReopen: row.memo.canReopen, removed: row.memo.removed,
          items: row.memo.items.map(item => ({
            reason: item.staffNote, status: item.itemStatus, defect: item.defectCategory,
          })),
        },
      })),
    };
  }

  @Post(':allotmentId')
  @ApiOperation({ summary: 'Issue a defect memo for an applicable checklist item' })
  async issue(
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
    @CurrentUser() actor: AuthActor,
    @Body() dto: CollegeDefectDto,
  ) {
    const memo = await this.memos.issueCollegeMemo(allotmentId, dto, actor);
    return { id: memo.id, memoNumber: memo.memoNumber };
  }
}
