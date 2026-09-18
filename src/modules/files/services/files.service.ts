import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MediaFile } from '../entities/file.entity';
import { EntityManager, In, Repository, Transaction } from 'typeorm';
import { DocumentType, FileCategory } from '../enums/file-category.enum';
import { StorageService } from '../../storage/interface/storage.interface';
import { STORAGE_SERVICE } from '../../storage/constants/storage.constant';

@Injectable()
export class FilesService {
  constructor(
    @InjectRepository(MediaFile)
    private readonly mediaFileRepo: Repository<MediaFile>,
    @Inject(STORAGE_SERVICE)
    private storageService: StorageService,
    // private readonly sequelize: Sequelize,
  ) {}

  async uploadFile(
    file: Express.Multer.File,
    category: FileCategory,
    documentType?: DocumentType,
    manager?: EntityManager,
  ): Promise<MediaFile> {
    const repository = manager
      ? manager.getRepository(MediaFile)
      : this.mediaFileRepo;
    try {
      // Upload file to storage
      const fileName = await this.storageService.uploadFile(file, category);

      // Save file metadata to database
      const mediaFile = await this.mediaFileRepo.create({
        fileName,
        originalFileName: file.originalname,
        fileType: file.mimetype,
        category: category,
        documentType: documentType,
      });

      return repository.save(mediaFile);
    } catch (error) {
      throw new BadRequestException('Failed to upload file');
    }
  }

  async uploadMultipleFiles(
    files: Express.Multer.File[],
    category: FileCategory,
    documentType: DocumentType,
  ): Promise<MediaFile[]> {
    // const uploadedFiles: MediaFile[] = [];

    // for (const file of files) {
    //   const uploaded = await this.uploadFile(file, category);
    //   uploadedFiles.push(uploaded);
    // }

    // return uploadedFiles;
    return Promise.all(
      files.map((file) => this.uploadFile(file, category, documentType)),
    );
  }

  async deleteFiles(ids: number[], transaction?: Transaction): Promise<void> {
    if (!ids || ids.length === 0) return;

    // if (!transaction) {
    //   transaction = await this.sequelize.transaction();
    // }

    const mediaFiles = await this.mediaFileRepo.find({
      where: { id: In(ids) },
    });

    if (mediaFiles.length === 0) {
      throw new BadRequestException('No files found for deletion');
    }

    for (const file of mediaFiles) {
      await this.storageService.deleteFile(file.fileName);
    }
    await this.mediaFileRepo.delete(ids);
  }
}
