import { setSeederFactory } from 'typeorm-extension';
import { UserRole } from '../../modules/users/enums/user-role.enum';
import { UserStatus } from '../../modules/users/enums/user-status.enum';
import { User } from '../../modules/users/entities/user.entity';

export default setSeederFactory(User, (faker) => {
  const user = new User();

  user.firstName = faker.person.firstName();
  user.lastName = faker.person.lastName();
  user.name = `${user.firstName} ${user.lastName}`;
  user.email = faker.internet.email();
  user.password = 'Password@123';
  user.role = UserRole.STUDENT;
  user.status = UserStatus.ACTIVE;

  return user;
});
