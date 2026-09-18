import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import path from 'path';
import { Observable } from 'rxjs';
import * as fs from 'fs/promises';
import sharp from 'sharp';

export class ProcessAndSaveImageInterceptor implements NestInterceptor {
  async intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest();
    const file = request.file as Express.Multer.File;

    if (!file) {
      throw new BadRequestException('File is required');
    }
    // Ensure directory exists
    const uploadDir = path.join(process.cwd(), 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });

    // Generate unique webp filename
    const fileName = `compressed-${Date.now()}-${Math.round(Math.random() * 1e9)}.webp`;
    const outputPath = path.join(uploadDir, fileName);

    // Compress & Process Image Buffer with Sharp
    const compressedBuffer = await sharp(file.buffer)
      .resize({ width: 1200, fit: 'inside', withoutEnlargement: true }) // Optional resize
      .webp({ quality: 80 }) // Convert to WebP with 80% quality
      .toBuffer();

    // Write compressed buffer directly to disk
    await fs.writeFile(outputPath, compressedBuffer);

    request.processedFile = {
      originalName: file.originalname,
      fileName,
      path: outputPath,
      mimeType: 'image/webp',
      size: compressedBuffer.length,
    };

    return next.handle();
  }
}
