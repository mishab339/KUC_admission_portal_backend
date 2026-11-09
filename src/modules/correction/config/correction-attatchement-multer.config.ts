
import { memoryStorage } from 'multer';

export const multerOptions = {
  storage: memoryStorage(), // Required so req.files[i].buffer exists in RAM
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
};