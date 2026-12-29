import { SetMetadata } from '@nestjs/common';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';

export const PERMISSION_KEY = 'permissions';
export type StaffGrant = { module: PermissionModule; action: PermissionAction };
export const Permissions = (
  module: PermissionModule,
  action: PermissionAction,
) => SetMetadata(PERMISSION_KEY, { module, action });
