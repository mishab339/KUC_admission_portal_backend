import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ActivityStatus } from '@/modules/section-staffs/enum/activity-status.enum';
import { ActivityType } from '@/modules/section-staffs/enum/activity-type.enum';
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { PERMISSION_KEY, StaffGrant } from '../decorator/permissions.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
  private readonly logger = new Logger(PermissionGuard.name);

  constructor(
    private reflector: Reflector,
    private staff: SectionStaffServices,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    const grant = this.reflector.getAllAndOverride<StaffGrant>(
      PERMISSION_KEY,
      targets,
    );
    const user = context.switchToHttp().getRequest().user;
    // RolesGuard first restricts which roles may enter this route.
    if (!grant || user?.role === UserRole.ADMIN) return true;
    if (user?.role !== UserRole.SECTION) {
      const roles = this.reflector.getAllAndOverride<UserRole[]>(
        'roles',
        targets,
      );
      return !!user && !!roles?.includes(user.role);
    }
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const started = Date.now();
    const operation = context.getClass().name + '.' + context.getHandler().name;
    response.once('close', () => {
      const responseCode = response.writableFinished
        ? response.statusCode
        : 499;
      void this.staff
        .logActivity({
          staffId: user.staffId,
          staffName: user.staffName ?? user.email,
          staffEmail: user.email,
          module: grant.module,
          activityType: grant.action as string as ActivityType,
          status:
            responseCode < 400 ? ActivityStatus.SUCCESS : ActivityStatus.FAILED,
          description: operation,
          requestMethod: request.method,
          requestUrl: request.route?.path,
          metadata: { parameters: request.params },
          ipAddress: request.ip,
          responseCode,
          executionTime: Date.now() - started,
        })
        .catch(() =>
          this.logger.error('Unable to record staff activity for ' + operation),
        );
    });
    if (!user.staffId) return false;
    const requiresView =
      grant.action !== PermissionAction.VIEW &&
      (grant.module === PermissionModule.NOTIFICATIONS ||
        grant.module === PermissionModule.FLASH_NEWS ||
        grant.module === PermissionModule.SEAT_MATRIX ||
        (grant.module === PermissionModule.REPORTS && grant.action === PermissionAction.EXPORT));
    if (!requiresView) return this.staff.hasPermission(user.staffId, grant.module, grant.action);
    const [canView, canPerformAction] = await this.staff.checkPermissions(user.staffId, [
      { module: grant.module, action: PermissionAction.VIEW },
      grant,
    ]);
    return canView && canPerformAction;
  }
}
