// src/modules/auth/dto/responses/me.response.dto.ts

import { Expose } from 'class-transformer';
import { UserRole } from '@/modules/users/enums/user-role.enum';

export class MeResponseDto {
  @Expose()
  id!: string;

  @Expose()
  fullName!: string;

  @Expose()
  email!: string;

  @Expose()
  phoneNumber!: string | null;

  @Expose()
  role!: UserRole;

  @Expose()
  isActive!: boolean;

  @Expose()
  isVerified!: boolean;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
