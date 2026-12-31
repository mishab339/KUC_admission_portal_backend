import { FilterNotificationDto } from './dto/filter-notification.dto';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule as GrantModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction as GrantAction } from '@/modules/section-staffs/enum/permission-action.enum';
import {
  Body,
  Controller,
  ForbiddenException,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { NotificationService } from '@/modules/notifications/notification.service';
import {
  CreateNotificationDto,
  UpdateNotificationDto,
} from '@/modules/notifications/dto/create-notification.dto';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';

@ApiTags('Notification')
@Controller('notification')
@UseGuards(JwtAuthGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  // ─────────────────────────────────────────────────────────────
  // POST /notifications
  // Only admin / staff should be allowed to create notifications.
  // ─────────────────────────────────────────────────────────────
  @Post()
  @Permissions(GrantModule.NOTIFICATIONS, GrantAction.CREATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Create notification' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'notification created successfully',
  })
  @ApiBody({ type: CreateNotificationDto })
  async create(
    @Body() createNotificationDto: CreateNotificationDto,
    @CurrentUser('id') userId: string,
  ) {
    const notification = await this.notificationService.create(
      createNotificationDto,
      userId,
    );

    return {
      status: HttpStatus.OK,
      message: 'Notification created successfully',
      data: notification,
    };
  }

  @Put(':id')
  @Permissions(GrantModule.NOTIFICATIONS, GrantAction.UPDATE)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @ApiOperation({ summary: 'Update notification' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'notification updated successfully',
  })
  @ApiBody({ type: UpdateNotificationDto })
  async update(
    @Param('id') notificationId: string,
    @Body() dto: UpdateNotificationDto,
    @CurrentUser('role') role: UserRole,
    @CurrentUser('id') userId: string,
  ) {
    const notification = await this.notificationService.updateNotification(
      notificationId,
      dto,
      userId,
      role,
    );

    return {
      status: HttpStatus.OK,
      message: 'Notification updated successfully',
      data: notification,
    };
  }
  // ─────────────────────────────────────────────────────────────
  // GET /notifications
  // Returns the authenticated user's notifications with read state.
  // ─────────────────────────────────────────────────────────────
  @Get()
  async findMyNotifications(@CurrentUser('id') userId: string) {
    const notifications = await this.notificationService.findForUser(userId);

    return {
      success: true,
      data: notifications,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // GET /notifications/unread-count
  // Used by the bell icon badge.
  // ─────────────────────────────────────────────────────────────
  @Get('unread-count')
  async unreadCount(@Request() req: any) {
    const userId = req.user.id;
    const count = await this.notificationService.unreadCount(userId);
    return { success: true, data: { count } };
  }
  // ─────────────────────────────────────────────────────────────
  // Personal inbox is scoped to the signed-in recipient.
  // ─────────────────────────────────────────────────────────────
  @Get('inbox')
  @Roles(UserRole.SECTION, UserRole.COLLEGE)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Search your own incoming notifications' })
  inbox(@CurrentUser('id') userId: string, @Query() filters: FilterNotificationDto) {
    return this.notificationService.inbox(userId, filters);
  }

  @Get('sent')
  @Permissions(GrantModule.NOTIFICATIONS, GrantAction.VIEW)
  @Roles(UserRole.SECTION)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Search only notifications you created' })
  sent(@CurrentUser('id') userId: string, @Query() filters: FilterNotificationDto) {
    if (!userId) throw new ForbiddenException();
    return this.notificationService.findAll(filters, userId);
  }

  @Get('all')
  @Roles(UserRole.ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Search and paginate admin notifications' })
  async findAll(@Query() filters: FilterNotificationDto) {
    const result = await this.notificationService.findAll(filters);
    return { success: true, ...result };
  }

  // ─────────────────────────────────────────────────────────────
  // PATCH /notifications/:id/read
  // ─────────────────────────────────────────────────────────────
  @Patch(':id/read')
  @HttpCode(HttpStatus.OK)
  async markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: any,
  ) {
    const userId = req.user.id;
    await this.notificationService.markAsRead(id, userId);
    return { success: true, message: 'Notification marked as read' };
  }

  // ─────────────────────────────────────────────────────────────
  // PATCH /notifications/read-all
  // ─────────────────────────────────────────────────────────────
  @Patch('read-all')
  @HttpCode(HttpStatus.OK)
  async markAllAsRead(@Request() req: any) {
    const userId = req.user.id;
    await this.notificationService.markAllAsRead(userId);
    return { success: true, message: 'All notifications marked as read' };
  }

  // ─────────────────────────────────────────────────────────────
  // DELETE /notifications/:id   (admin / creator only)
  // ─────────────────────────────────────────────────────────────
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(GrantModule.NOTIFICATIONS, GrantAction.DELETE)
  async remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    const requesterId = req.user.id;
    const requesterRole = req.user.role;
    await this.notificationService.remove(id, requesterId, requesterRole);
    return { success: true, message: 'Notification deleted' };
  }
}
