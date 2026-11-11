import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import { User } from '@/modules/users/entities/user.entity';
import { resolve } from 'path';

export default class AdminSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    console.log('Factory path:', resolve(__dirname, 'factories/**/*{.ts,.js}'));
    const userRepository = dataSource.getRepository(User);

    // 1. Strict Environment Variable Validation Guards
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword) {
      console.error(
        'CRITICAL SEED ERROR: ADMIN_EMAIL or ADMIN_PASSWORD environment variables are missing. Skipping admin creation.',
      );
      return;
    }

    const adminExist = await userRepository.exists({
      where: {
        email: process.env.ADMIN_EMAIL,
      },
    });

    try {
      if (adminExist) {
        console.log('Admin already exists');
        return;
      }
      const admin = userRepository.create({
        name: 'Super Admin',
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        isEmailVerified: true,
      });
      await userRepository.save(admin);

      // bulk fake data — only for non-prod
      if (process.env.NODE_ENV !== 'production') {
        const userFactory = factoryManager.get(User);
        console.log(userFactory);
        await userFactory.saveMany(1000);
      }

      console.log(
        `[SEED] Success: Root admin database row initialized securely.`,
      );
    } catch (error) {
      console.error(
        '[SEED] Fatal crash during Admin seeding transaction execution:',
        error,
      );
      throw error; // Re-throw so the seeding runner reports a non-zero exit code to CI/CD pipelines
    }
  }
}
