import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FileCompressionService } from '../files/services/file-compression.service';
import { STORAGE_SERVICE } from './constants/storage.constant';
import { LocalDiskStorageService } from './storage.service';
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
