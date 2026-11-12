import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FileCompressionService } from '@/modules/files/services/file-compression.service';
import { STORAGE_SERVICE } from '@/modules/storage/constants/storage.constant';
import { LocalDiskStorageService } from '@/modules/storage/storage.service';
// import { STORAGE_SERVICE } from 'src/storage/constants';
// import { LocalDiskStorageService } from 'src/storage/local-disk-storage.service';
// import { FileCompressionService } from 'src/files/services/file-compression.service';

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
