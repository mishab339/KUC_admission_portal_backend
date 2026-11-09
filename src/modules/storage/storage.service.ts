import * as fs from 'fs';
import * as path from 'path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '@/modules/storage/interface/storage.interface';
import { FileCompressionService } from '@/modules/files/services/file-compression.service';
import { FileCategory } from '@/modules/files/enums/file-category.enum';
// import { StorageService } from '@/modules/storage/interfaces/storage.interface';
// import { FileCategory } from 'src/files/enums/file-category.enum';
// import { FileCompressionService } from 'src/files/services/file-compression.service';

@Injectable()
export class LocalDiskStorageService implements StorageService {
  private readonly uploadPath: string;
  private readonly baseUrl: string;

  constructor(
    private configService: ConfigService,
    private compressionService: FileCompressionService,
  ) {
    this.uploadPath = this.configService.get<string>(
      'UPLOAD_PATH',
      './uploads',
    );
    this.baseUrl = this.configService.get<string>(
      'BASE_URL',
      'http://localhost:3000',
    );

    if (!fs.existsSync(this.uploadPath)) {
      fs.mkdirSync(this.uploadPath, { recursive: true });
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    category: FileCategory,
  ): Promise<string> {
    const { buffer, filename } =
      await this.compressionService.compressFile(file);

    const categoryPath = path.join(this.uploadPath, category);

    if (!fs.existsSync(categoryPath)) {
      fs.mkdirSync(categoryPath, { recursive: true });
    }

    const filePath = path.join(categoryPath, filename);

    await fs.promises.writeFile(filePath, buffer);

    return `${category}/${filename}`;
  }

  async deleteFile(fileName: string): Promise<void> {
    const filePath = path.join(this.uploadPath, fileName);

    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  }

  getFileUrl(fileName: string | null): string | null {
    if (!fileName) return null;
    return `${this.baseUrl}/uploads/${encodeURI(fileName)}`;
  }
}
