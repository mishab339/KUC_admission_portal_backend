import { UserRole } from '@/modules/users/enums/user-role.enum';

export class CreateApplicantUserDto {
  name!: string;
  email!: string;
  mobileNumber!: string;
  password!: string;
  role!: UserRole;
}
