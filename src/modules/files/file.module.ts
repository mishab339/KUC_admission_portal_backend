// import { Module } from '@nestjs/common';
// import { SequelizeModule } from '@nestjs/sequelize';
// import { MediaFile } from './models/media-files.model';
// import { FilesService } from './services/files.service';
// import { CommonModule } from 'src/common/common.module';
// import { StorageModule } from 'src/storage/storage.module';
// import { FileCleanupService } from './services/file-cleanup.service';
// import { FileCompressionService } from './services/file-compression.service';

import { Module } from '@nestjs/common';
import { MediaFile } from './entities/file.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StorageModule } from '../storage/storage.module';
import { FilesService } from './services/files.service';
import { FileCleanupService } from './services/file-cleanup.service';
import { FileCompressionService } from './services/file-compression.service';

@Module({
  imports: [
    // CommonModule,
    StorageModule,
    TypeOrmModule.forFeature([MediaFile]),
  ],
  controllers: [],
  providers: [FilesService, FileCleanupService, FileCompressionService],
  exports: [FilesService, FileCompressionService],
})
export class FilesModule {}
