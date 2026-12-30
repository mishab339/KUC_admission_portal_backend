import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FileCompressionService } from '@/modules/files/services/file-compression.service';
import { STORAGE_SERVICE } from '@/modules/storage/constants/storage.constant';
import { LocalDiskStorageService } from '@/modules/storage/storage.service';

@Module({
  imports: [ConfigModule],
  providers: [
    FileCompressionService,
    {
      provide: STORAGE_SERVICE,
      useClass: LocalDiskStorageService,
    },
  ],
  exports: [STORAGE_SERVICE, FileCompressionService],
})
export class StorageModule {}
