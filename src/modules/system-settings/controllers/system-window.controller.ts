import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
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
  Put,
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
@Roles(UserRole.ADMIN)
@Controller('system/admin/windows')
export class AdminSystemWindowController {
  constructor(private readonly systemWindowService: SystemWindowService) {}

  @Put()
  @HttpCode(HttpStatus.OK)
  async setWindow(
    @Body() dto: CreateSystemWindowDto,
    @CurrentUser('id') userId: string,
  ) {
    const adminId = userId;
    const window = await this.systemWindowService.setWindow(dto, adminId);

    return {
      message: `System window '${window.key}' configured successfully.`,
      window: {
        key: window.key,
        label: window.label,
        startsAt: window.startsAt.toISOString(),
        endsAt: window.endsAt.toISOString(),
        isActive: window.isActive,
        statusReason: window.statusReason,
        updatedByAdminId: window.updatedBy,
        updatedAt: window.updatedAt,
      },
    };
  }

  @Patch(':key/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleWindow(
    @Param('key') key: WindowType,
    @Body() dto: ToggleWindowDto,
    @CurrentUser('id') userId: string,
  ) {
    console.log(typeof dto.isActive);
    console.log(dto);
    const adminId = userId;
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

  @Get()
  async findAllWindow(@Query('key') key?: WindowType): Promise<SystemWindow[]> {
    const result = await this.systemWindowService.getAllWindows(key);

    return result;
  }

  @Get(':key')
  async getWindow(@Param('key') key: WindowType) {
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
