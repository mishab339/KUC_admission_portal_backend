import { SectionDashboardController } from './section-dashboard.controller';
import { SectionDashboardService } from './section-dashboard.service';
import { Module } from '@nestjs/common';
import { SectionStaffController } from '@/modules/section-staffs/section-staffs.controller';
import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { ActivityLog } from '@/modules/section-staffs/entities/activity-log.entity';
import { LoginHistory } from '@/modules/section-staffs/entities/login-history.entity';
import { PermissionPreset } from '@/modules/section-staffs/entities/permission-preset.entity';
import { SectionStaffPermission } from '@/modules/section-staffs/entities/section-staff-permission.entity';
import { MailServices } from '@/modules/mail/mail.service';
import { MailModule } from '@/modules/mail/mail.module';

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
  controllers: [SectionStaffController, SectionDashboardController],
  providers: [SectionStaffServices, SectionDashboardService],
  exports: [SectionStaffServices],
})
export class SectionStaffModule {}
