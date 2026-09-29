import { Module } from '@nestjs/common';
import { AnnouncementsController } from '@/modules/announcements/announcements.controller';
import { AnnouncementsService } from '@/modules/announcements/announcements.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Announcements } from '@/modules/announcements/entities/announcement.entity';
import { MulterModule } from '@nestjs/platform-express';

@Module({
  imports: [
    TypeOrmModule.forFeature([Announcements]),
    MulterModule.register({ dest: './uploads/announcements' }),
  ],
  controllers: [AnnouncementsController],
  providers: [AnnouncementsService],
  exports: [AnnouncementsService],
})
export class AnnouncementModule {}
