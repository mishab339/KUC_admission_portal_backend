import { ApplicantCleanupService } from './services/applicant-cleanup.service';
import { ApplicantCleanupController } from './controllers/applicant-cleanup.controller';
import { BackupService } from './services/backup.service';
import { BackupController } from './controllers/backup.controller';
import { Module } from '@nestjs/common';
import { SystemSettingsService } from '@/modules/system-settings/services/system-settings.service';
import { SystemSettingsController } from '@/modules/system-settings/controllers/system-settings.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SystemSetting } from '@/modules/system-settings/entities/system-settings.entity';
import { AdminSystemWindowController } from '@/modules/system-settings/controllers/system-window.controller';
import { SystemWindowService } from '@/modules/system-settings/services/system-window.service';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SystemSetting, SystemWindow])],
  providers: [ApplicantCleanupService, BackupService, SystemSettingsService, SystemWindowService],
  controllers: [ApplicantCleanupController, BackupController, SystemSettingsController, AdminSystemWindowController],
  exports: [SystemSettingsService, SystemWindowService],
})
export class SystemSettingsModule {}
