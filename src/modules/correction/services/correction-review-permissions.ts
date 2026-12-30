import { ForbiddenException } from '@nestjs/common';
import { EntityManager, IsNull } from 'typeorm';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { SectionStaffPermission } from '@/modules/section-staffs/entities/section-staff-permission.entity';
import { SectionStaffStatus } from '@/modules/section-staffs/enum/section-staff-status.enum';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import type { ApplicationCorrectionDto } from '../dto/correction-request.dto';
import { CorrectionRequestStatus } from '../enums/correction-request.enum';

export async function requireCorrectionReviewer(
  manager: EntityManager,
  userId: string,
  status?: CorrectionRequestStatus,
  correction?: ApplicationCorrectionDto,
) {
  if (!userId) throw new ForbiddenException('Reviewer required');
  const staff = await manager.findOne(SectionStaff, {
    where: {
      user: { id: userId, role: UserRole.SECTION, status: UserStatus.ACTIVE, deletedAt: IsNull() },
      deletedAt: IsNull(), status: SectionStaffStatus.ACTIVE,
    },
    lock: { mode: 'pessimistic_read' },
  });
  if (!staff) throw new ForbiddenException('An active section reviewer is required');
  if (correction) {
    const documentChange = correction.attachmentId != null || correction.documentType != null;
    const module = documentChange ? PermissionModule.DOCUMENTS : PermissionModule.APPLICATIONS;
    const viewGrants = await manager.find(SectionStaffPermission, {
      where: { staffId: staff.id, module, action: PermissionAction.VIEW, isGranted: true },
    });
    if (!viewGrants.some(grant => grant.isValid()))
      throw new ForbiddenException(documentChange
        ? 'Document viewing permission required for document corrections'
        : 'Application viewing permission required for profile or marks corrections');
  }
  const grants = await manager.find(SectionStaffPermission, {
    where: { staffId: staff.id, module: PermissionModule.STUDENT_VERIFICATION, isGranted: true },
  });
  const required = [PermissionAction.VIEW, PermissionAction.UPDATE];
  if (status === CorrectionRequestStatus.FIXED) required.push(PermissionAction.APPROVE);
  if (status === CorrectionRequestStatus.REJECTED) required.push(PermissionAction.REJECT);
  for (const action of required) {
    if (!grants.some(grant => grant.action === action && grant.isValid()))
      throw new ForbiddenException('Missing correction permission: ' + action);
  }
}
