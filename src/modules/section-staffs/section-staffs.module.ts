import { Module } from '@nestjs/common';
import { SectionStaffController } from './section-staffs.controller';
import { SectionStaffServices } from './section-staffs.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SectionStaff } from './entities/section-staff.entity';
import { ActivityLog } from './entities/activity-log.entity';
import { LoginHistory } from './entities/login-history.entity';
import { PermissionPreset } from './entities/permission-preset.entity';
import { SectionStaffPermission } from './entities/section-staff-permission.entity';
import { MailServices } from '../mail/mail.service';
import { MailModule } from '../mail/mail.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SectionStaff,
      ActivityLog,
      LoginHistory,
      PermissionPreset,
      SectionStaffPermission,
    ]),
    MailModule
  ],
  controllers: [SectionStaffController],
  providers: [SectionStaffServices],
  exports: [SectionStaffServices],
})
export class SectionStaffModule {}
