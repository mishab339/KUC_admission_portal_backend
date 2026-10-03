import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import {
  CreateSystemWindowDto,
  ToggleWindowDto,
} from '@/modules/system-settings/dto/system-window.dto';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { SystemWindowService } from '@/modules/system-settings/services/system-window.service';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

@ApiTags('Admin — System Windows')
@ApiBearerAuth()
@Controller('admin/windows')
export class AdminSystemWindowController {
  constructor(private readonly systemWindowService: SystemWindowService) {}

  @Patch(':key/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleWindow(
    @Param('key') key: WindowType,
    @Body() dto: ToggleWindowDto,
    @Req() req: any,
  ) {
    const adminId = req.user.id;
    const window = await this.systemWindowService.toggleWindowStatus(
      key,
      adminId,
      dto.isActive,
      dto.reason,
    );

    return {
      message: `Window '${key}' is now ${window.isActive ? 'ACTIVE' : 'INACTIVE'}.`,
      window,
    };
  }

  @Get(':key')
async getWindowInfo(@Param('key') key: string) {
  const window = await this.systemWindowService.getWindow(key);

  if (!window) {
    throw new NotFoundException(`No window configured for key '${key}'.`);
  }

  // Format response for frontend right at the HTTP boundary
  return {
    key: window.key,
    startsAt: new Date(window.startsAt).toISOString(),
    endsAt: new Date(window.endsAt).toISOString(),
    isActive: window.isActive,
  };
}
}
