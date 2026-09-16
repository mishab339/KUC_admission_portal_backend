// import { BadRequestException } from '@nestjs/common';
// import { randomUUID } from 'crypto';
// import { existsSync, mkdirSync } from 'fs';
// import { diskStorage } from 'multer';
// import { extname, join } from 'path';

// export const MAX_FILES_PER_MESSAGE = 5;
// export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB — ADJUST to your policy
// const ALLOWED_MIME_TYPES = new Set([
//   'application/pdf',
//   'image/jpeg',
//   'image/png',
//   'image/webp',
// ]);

// const UPLOAD_ROOT =
//   process.env.CORRECTION_UPLOAD_ROOT ?? './uploads/correction-requests';

// export const correctionAttachmentMulterOptions = {
//   storage: diskStorage({
//     destination: (req, file, cb) => {
//       // Date-partitioned directories (YYYY/MM/DD), same convention as your
//       // existing document uploads — keeps any single directory from
//       // growing unbounded over the admission cycle.
//       const now = new Date();
//       const datePath = join(
//         String(now.getFullYear()),
//         String(now.getMonth() + 1).padStart(2, '0'),
//         String(now.getDate()).padStart(2, '0'),
//       );
//       const fullPath = join(UPLOAD_ROOT, datePath);
//       if (!existsSync(fullPath)) mkdirSync(fullPath, { recursive: true });
//       cb(null, fullPath);
//     },
//     filename: (req, file, cb) => {
//       // Never trust the original filename for storage — UUID + original
//       // extension only. Original name is preserved separately in the DB
//       // for display purposes.
//       const uniqueName = `${randomUUID()}${extname(file.originalname)}`;
//       cb(null, uniqueName);
//     },
//   }),
//   limits: {
//     fileSize: MAX_FILE_SIZE_BYTES,
//     files: MAX_FILES_PER_MESSAGE,
//   },
//   fileFilter: (
//     req: unknown,
//     file: Express.Multer.File,
//     cb: (error: Error | null, acceptFile: boolean) => void,
//   ) => {
//     if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
//       cb(
//         new BadRequestException(
//           `Unsupported file type: ${file.mimetype}. Allowed: PDF, JPEG, PNG, WebP.`,
//         ),
//         false,
//       );
//       return;
//     }
//     cb(null, true);
//   },
// };

import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { randomUUID } from 'crypto';

export const MAX_FILES_PER_MESSAGE = 5;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB — ADJUST to your policy

const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

// ADJUST: base upload directory — matches your existing document-upload convention
const UPLOAD_ROOT = process.env.CORRECTION_UPLOAD_ROOT ?? './uploads/correction-requests';

export const correctionAttachmentMulterOptions = {
  storage: diskStorage({
    destination: (req, file, cb) => {
      // Date-partitioned directories (YYYY/MM/DD), same convention as your
      // existing document uploads — keeps any single directory from
      // growing unbounded over the admission cycle.
      const now = new Date();
      const datePath = join(
        String(now.getFullYear()),
        String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0'),
      );
      const fullPath = join(UPLOAD_ROOT, datePath);
      if (!existsSync(fullPath)) mkdirSync(fullPath, { recursive: true });
      cb(null, fullPath);
    },
    filename: (req, file, cb) => {
      // Never trust the original filename for storage — UUID + original
      // extension only. Original name is preserved separately in the DB
      // for display purposes.
      const uniqueName = `${randomUUID()}${extname(file.originalname)}`;
      cb(null, uniqueName);
    },
  }),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_MESSAGE,
  },
  fileFilter: (req: unknown, file: Express.Multer.File, cb: (error: Error | null, acceptFile: boolean) => void) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new BadRequestException(`Unsupported file type: ${file.mimetype}. Allowed: PDF, JPEG, PNG, WebP.`), false);
      return;
    }
    cb(null, true);
  },
};