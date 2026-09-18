import { Injectable, Logger } from '@nestjs/common';
import sharp from 'sharp';
import * as jpeg from 'jpeg-js';
import * as path from 'path';

@Injectable()
export class FileCompressionService {
  private readonly logger = new Logger(FileCompressionService.name);

  private repairJPEG(buffer: Buffer): Buffer {
    try {
      const raw = jpeg.decode(buffer, {
        useTArray: true,
        tolerantDecoding: true,
      });

      const repaired = jpeg.encode(raw, 80);
      return repaired.data;
    } catch (err) {
      if (err instanceof Error) {
        this.logger.error(`JPEG repair failed: ${err.message}`);
        return buffer;
      }
      throw err;
    }
  }

  async compressFile(
    file: Express.Multer.File,
    options?: {
      quality?: number;
      maxWidth?: number;
      format?: 'jpeg' | 'png' | 'webp';
    },
  ): Promise<{ buffer: Buffer; filename: string }> {
    try {
      const timestamp = Date.now();
      const originalName = path.parse(file.originalname).name;
      const ext = path.extname(file.originalname);

      let processedBuffer = file.buffer;
      let processedFilename = `${timestamp}-${file.originalname}`;

      console.log('File Buffer Exists?:', !!file.buffer);
      console.log('File Path Exists?:', file.path);

      if (file.mimetype.startsWith('image/')) {
        if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/jpg') {
          processedBuffer = this.repairJPEG(file.buffer);
        }

        const format = options?.format || 'jpeg';
        const quality = options?.quality || 30;
        const maxWidth = options?.maxWidth;

        processedFilename = `${timestamp}-${originalName}.${format}`;

        let sharpInstance = sharp(processedBuffer).rotate().ensureAlpha();

        if (maxWidth) {
          sharpInstance = sharpInstance.resize({ width: maxWidth });
        }

        if (format === 'jpeg') {
          processedBuffer = await sharpInstance
            .toFormat('jpeg', { quality })
            .toBuffer();
        } else if (format === 'png') {
          processedBuffer = await sharpInstance
            .toFormat('png', { quality })
            .toBuffer();
        } else if (format === 'webp') {
          processedBuffer = await sharpInstance
            .toFormat('webp', { quality })
            .toBuffer();
        }
      }

      return {
        buffer: processedBuffer,
        filename: processedFilename,
      };
    } catch (error) {
      if (error instanceof Error) {
        this.logger.error(
          `Error compressing file: ${error.message}`,
          error.stack,
        );
        throw new Error(`Error processing file: ${error.message}`);
      }
      throw error;
    }
  }
}
