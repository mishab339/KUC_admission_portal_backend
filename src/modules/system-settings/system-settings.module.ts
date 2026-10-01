import { Module } from '@nestjs/common';
import { SystemSettingsService } from '@/modules/system-settings/services/system-settings.service';
import { SystemSettingsController } from '@/modules/system-settings/controllers/system-settings.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SystemSetting } from '@/modules/system-settings/entities/system-settings.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SystemSetting])],
  providers: [SystemSettingsService],
  controllers: [SystemSettingsController],
  exports: [SystemSettingsService],
})
export class SystemSettingsModule {}
