import { setSeederFactory } from 'typeorm-extension';
import { UserRole } from '../../../modules/users/enums/user-role.enum';
import { UserStatus } from '../../../modules/users/enums/user-status.enum';
import { User } from '../../../modules/users/entities/user.entity';

export const UserFactory = setSeederFactory(User, (faker) => {
  const user = new User();

  user.name = faker.person.fullName();
  user.email = faker.internet.email();
  user.password = 'Password@123';
  user.status = UserStatus.ACTIVE;
  ((user.mobileNumber = faker.phone.number()),
    // user.role = faker.helpers.arrayElement([
    //   UserRole.APPLICANT,
    //   UserRole.COLLEGE,
    //   UserRole.SECTION,
    // ]);
    (user.role = UserRole.APPLICANT));

  return user;
});
