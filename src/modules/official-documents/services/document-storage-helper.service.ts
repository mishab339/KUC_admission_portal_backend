import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EntityManager } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
import { FilesService } from '@/modules/files/services/files.service';
import { MediaFile } from '@/modules/files/entities/file.entity';
import {
  DocumentType,
  FileCategory,
} from '@/modules/files/enums/file-category.enum';

@Injectable()
export class DocumentStorageHelper {
  private readonly uploadPath: string;

  constructor(
    private readonly filesService: FilesService,
    private readonly configService: ConfigService,
  ) {
    this.uploadPath = this.configService.get<string>(
      'UPLOAD_PATH',
      './uploads',
    );
  }

  async savePdfBuffer(
    pdfBuffer: Buffer,
    fileName: string,
    documentType: DocumentType,
    manager?: EntityManager,
  ): Promise<MediaFile> {
    const syntheticMulterFile = {
      fieldname: 'file',
      originalname: fileName,
      encoding: '7bit',
      mimetype: 'application/pdf',
      size: pdfBuffer.length,
      buffer: pdfBuffer,
    } as Express.Multer.File;

    return this.filesService.uploadFile(
      syntheticMulterFile,
      FileCategory.DOCUMENT,
      documentType,
      manager,
    );
  }

  async readStoredPdf(file: MediaFile | null | undefined): Promise<Buffer> {
    if (!file) {
      throw new NotFoundException('Document PDF file not found');
    }
    const fullPath = path.join(this.uploadPath, file.fileName);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException('Stored PDF file is missing from disk');
    }
    return fs.promises.readFile(fullPath);
  }
}
