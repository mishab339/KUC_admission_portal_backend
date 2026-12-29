import { UserStatus } from '@/modules/users/enums/user-status.enum';
// src/modules/auth/dto/responses/me.response.dto.ts

import { Expose, Transform } from 'class-transformer';
import { UserRole } from '@/modules/users/enums/user-role.enum';

export class MeResponseDto {
  @Expose()
  id!: string;

  @Expose()
  @Transform(({ obj }) => obj.name, { toClassOnly: true })
  fullName!: string;

  @Expose()
  email!: string;

  @Expose()
  @Transform(({ obj }) => obj.mobileNumber ?? null, { toClassOnly: true })
  phoneNumber!: string | null;

  @Expose()
  role!: UserRole;

  @Expose()
  @Transform(({ obj }) => obj.status === UserStatus.ACTIVE, { toClassOnly: true })
  isActive!: boolean;

  @Expose()
  @Transform(({ obj }) => obj.isEmailVerified, { toClassOnly: true })
  isVerified!: boolean;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
