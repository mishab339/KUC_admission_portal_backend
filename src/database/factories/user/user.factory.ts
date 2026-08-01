import { setSeederFactory } from 'typeorm-extension';
import {faker} from '@faker-js/faker'
import { UserRole } from '../../../modules/users/enums/user-role.enum';
import { UserStatus } from '../../../modules/users/enums/user-status.enum';
import { User } from '../../../modules/users/entities/user.entity';


export const UserFactory = setSeederFactory(User, () => {
  const user = new User();

  user.name =  faker.person.fullName()
  user.email = faker.internet.email();
  user.password = 'Password@123';
  user.status = UserStatus.ACTIVE;
    user.role = faker.helpers.arrayElement([
    UserRole.APPLICANT,
    UserRole.COLLEGE,
    UserRole.SECTION,
  ]);

  return user;
});
