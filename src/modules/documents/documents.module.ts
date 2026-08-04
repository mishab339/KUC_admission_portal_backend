import { Module } from '@nestjs/common';
import { DocumentController } from './documents.controller';
import { DocumentService } from './documents.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantDocument } from './entities/docuemts.entity';
import { FilesModule } from '../files/file.module';

@Module({
  imports: [TypeOrmModule.forFeature([ApplicantDocument]),FilesModule],
  controllers: [DocumentController],
  providers: [DocumentService],
  exports: [DocumentService],
})
export class DocumentModule {}
