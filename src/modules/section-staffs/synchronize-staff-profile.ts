import { BadRequestException, ConflictException } from '@nestjs/common';
import { EntityManager, IsNull } from 'typeorm';
import { SectionStaff } from './entities/section-staff.entity';
import { User } from '@/modules/users/entities/user.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';

// Both callers lock the staff row before updating the linked account.
export async function synchronizeStaffProfile(
  manager: EntityManager,
  staff: SectionStaff,
  changes: { name?: string; phoneNumber?: string },
) {
  const account = await manager.findOne(User, {
    where: { Staff: { id: staff.id }, role: UserRole.SECTION, deletedAt: IsNull() },
    lock: { mode: 'pessimistic_write' },
  });
  if (!account) throw new ConflictException('No linked section account found');

  if (changes.name !== undefined && !changes.name?.trim())
    throw new BadRequestException('Name cannot be blank');

  const name = changes.name?.trim() ?? account.name;
  // Older staff accounts may only have a phone number in the staff record.
  const phoneNumber = changes.phoneNumber === undefined
    ? account.mobileNumber || staff.phoneNumber
    : changes.phoneNumber?.trim() ?? '';

  staff.staffName = name;
  staff.phoneNumber = phoneNumber;
  staff.email = account.email;
  account.name = name;
  account.mobileNumber = phoneNumber;
  await manager.update(User, account.id, { name, mobileNumber: phoneNumber });
  return account;
}
