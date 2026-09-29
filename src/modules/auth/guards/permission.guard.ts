import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Permission } from '@/modules/users/enums/permission.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { PERMISSION_KEY } from '@/modules/auth/decorator/permissions.decorator';

const ROLE_PERMISSION: Record<UserRole, Permission[]> = {
  [UserRole.ADMIN]: [...Object.values(Permission)],
  [UserRole.SECTION]: [
    Permission.VIEW_COLLEGE,
    Permission.VIEW_APPLICATION,
    Permission.APPROVE_APPLICATION,
    Permission.REJECT_APPLICATION,
    Permission.VIEW_USER,
    Permission.VIEW_DEPARTMENT,
    Permission.VIEW_COURSE,
    Permission.VIEW_REPORTS,
  ],
  [UserRole.COLLEGE]: [
    Permission.VIEW_COLLEGE,
    Permission.UPDATE_COLLEGE,
    Permission.VIEW_APPLICATION,
    Permission.UPDATE_APPLICATION,
    Permission.VIEW_DEPARTMENT,
    Permission.CREATE_DEPARTMENT,
    Permission.UPDATE_DEPARTMENT,
    Permission.VIEW_COURSE,
    Permission.CREATE_COURSE,
    Permission.UPDATE_COURSE,
  ],
  [UserRole.APPLICANT]: [
    Permission.VIEW_COLLEGE,
    Permission.CREATE_APPLICATION,
    Permission.UPDATE_APPLICATION,
    Permission.VIEW_APPLICATION,
    Permission.VIEW_COURSE,
  ],
};

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission || requiredPermission.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    const userPermission = ROLE_PERMISSION[user.role] || [];

    const hasAllPermission = requiredPermission.every((permission) =>
      userPermission.includes(permission),
    );

    if (!hasAllPermission) {
      throw new ForbiddenException(
        `User dows not have required permission. Required: ${requiredPermission.join(', ')}`,
      );
    }
    return true;
  }
}
