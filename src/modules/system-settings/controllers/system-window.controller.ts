import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { CancelSystemWindowDto, CreateSystemWindowDto } from '@/modules/system-settings/dto/system-window.dto';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { SystemWindowService } from '@/modules/system-settings/services/system-window.service';
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Admin — System Windows')
@ApiBearerAuth()
@Controller('admin/windows')
export class AdminSystemWindowController {
  constructor(private readonly systemWindowService: SystemWindowService) {}

  @Post()
  @ApiOperation({
    summary: 'Schedule a window of any type (application registration, admission, option edit, ...)',
    description:
      'Rejected if it overlaps an existing non-cancelled window of the SAME type. Different-typed windows may overlap freely.',
  })
  @ApiResponse({ status: 201, type: SystemWindow })
  create(@Body() dto: CreateSystemWindowDto, @CurrentUser('id') adminUserId: string) {
    return this.systemWindowService.create(dto, adminUserId);
  }

  @Get()
  @ApiOperation({ summary: 'List windows, optionally filtered by type' })
  @ApiQuery({ name: 'type', enum: WindowType, required: false })
  @ApiResponse({ status: 200, type: [SystemWindow] })
  list(@Query('type') type?: WindowType) {
    return this.systemWindowService.list(type);
  }

  @Patch(':windowId/cancel')
  @ApiOperation({ summary: 'Force-close a window early (soft — preserved for audit, not deleted)' })
  @ApiResponse({ status: 200, type: SystemWindow })
  cancel(
    @Param('windowId', new ParseUUIDPipe()) windowId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: CancelSystemWindowDto,
  ) {
    return this.systemWindowService.cancel(windowId, adminUserId, dto.reason);
  }
}