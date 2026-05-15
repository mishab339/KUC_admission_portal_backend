import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { UserRole } from '../../../modules/users/enums/user-role.enum';
import { UserStatus } from '../../../modules/users/enums/user-status.enum';
import { User } from '../../../modules/users/entities/user.entity';

export default class AdminSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    const userRepository = dataSource.getRepository(User);

    const adminExist = await userRepository.exists({
      where: {
        email: process.env.ADMIN_EMAIL,
      },
    });

    if (adminExist) {
      console.log('Admin already exists');
      return;
    }
    const admin = userRepository.create({
      // firstName: 'Super',
      // lastName: 'Admin',

      name: 'Super Admin',

      email: process.env.ADMIN_EMAIL,

      password: process.env.ADMIN_PASSWORD,

      role: UserRole.ADMIN,

      status: UserStatus.ACTIVE,

      isEmailVerified: true,
    });
    await userRepository.save(admin);
  }
}
