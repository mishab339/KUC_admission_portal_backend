export interface StorageService {
  uploadFile(file: Express.Multer.File, category: string): Promise<string>;
  deleteFile(fileName: string): Promise<void>;
  getFileUrl(fileName: string | null): string | null;
}
