import { Cron, CronExpression } from '@nestjs/schedule';
// import { AppLogger } from 'src/common/services/logger.service';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { STORAGE_SERVICE } from '@/modules/storage/constants/storage.constant';
import { StorageService } from '@/modules/storage/interface/storage.interface';
import { InjectRepository } from '@nestjs/typeorm';
import { MediaFile } from '@/modules/files/entities/file.entity';
import { LessThan, Repository } from 'typeorm';


@Injectable()
export class FileCleanupService {
  private readonly logger = new Logger(FileCleanupService.name);
  constructor(
    // private readonly logger: AppLogger,
    @Inject(STORAGE_SERVICE)
    private readonly storageService: StorageService,
    @InjectRepository(MediaFile)
    private readonly mediaFileRepo: Repository<MediaFile>,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupDeletedFiles() {
    const FIVE_DAYS_AGO = Date.now() - 5 * 24 * 60 * 60 * 1000;

    const cutoff = new Date(FIVE_DAYS_AGO);

    const files = await this.mediaFileRepo.find({
      withDeleted: true,
      where: { deletedAt: LessThan(cutoff) },
    });

    if (!files.length) {
      this.logger.log('No expired media found.');
      return;
    }
    this.logger.log(`Found ${files.length} files to clean.`);
    for (const file of files) {
      try {
        await this.storageService.deleteFile(file.fileName);
        await this.mediaFileRepo.remove(file);
        this.logger.log(`Deleted file ${file.fileName}`);
      } catch (err) {
        this.logger.error(`Failed to delete file ${file.fileName}`, err);
      }
    }
  }
}
