import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { PERMISSION_KEY, StaffGrant } from '../decorator/permissions.decorator';

@Injectable()
export class PermissionGuard implements CanActivate {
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
    return (
      !!user.staffId &&
      this.staff.hasPermission(user.staffId, grant.module, grant.action)
    );
  }
}
