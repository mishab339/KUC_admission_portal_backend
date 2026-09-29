import { Module } from '@nestjs/common';
import { DocumentController } from '@/modules/documents/documents.controller';
import { DocumentService } from '@/modules/documents/documents.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantDocument } from '@/modules/documents/entities/docuemts.entity';
import { FilesModule } from '@/modules/files/file.module';

@Module({
  imports: [TypeOrmModule.forFeature([ApplicantDocument]),FilesModule],
  controllers: [DocumentController],
  providers: [DocumentService],
  exports: [DocumentService],
})
export class DocumentModule {}
