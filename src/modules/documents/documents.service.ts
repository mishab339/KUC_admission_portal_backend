import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UploadPhotoSignatureResponseDto } from '../applications/dto/document.dto';
import { Application } from '../applications/entities/application.entity';
import { DocumentType, FileCategory } from '../files/enums/file-category.enum';
import {
  ApplicantDocument,
  DocumentVerificationStatus,
} from './entities/docuemts.entity';
import { FilesService } from '../files/services/files.service';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { DocumentDetailDto } from './dto/create-document.dto';
import { MediaFile } from '../files/entities/file.entity';

@Injectable()
export class DocumentService {
  constructor(
    @InjectRepository(ApplicantDocument)
    private readonly documentRepo: Repository<ApplicantDocument>,
    private readonly fileService: FilesService,
    private readonly dataSource: DataSource,
  ) {}

  private async createDocument(
    applicationId: string,
    file: Express.Multer.File,
    fileCategory: FileCategory,
    docType: DocumentType,
    manager?: EntityManager,
  ): Promise<{ document: ApplicantDocument; file: MediaFile }> {
    const entityManager =
      manager?.getRepository(ApplicantDocument) ?? this.documentRepo;

    const mediaFile = await this.fileService.uploadFile(
      file,
      fileCategory,
      docType,
    );

    const existingDoc = await this.findDocumentByAppId(
      applicationId,
      docType,
      manager,
    );

    if (existingDoc) {
      throw new ConflictException('Already submitted');
    }

    const document = entityManager.create({
      applicationId,
      documentType: docType,
      mediaFileId: mediaFile.id,
      status: DocumentVerificationStatus.PENDING,
    });

    const savedDocument = await entityManager.save(document);

    return { document: savedDocument, file: mediaFile };
  }

  async findDocumentByAppId(
    applicationId: string,
    docType: DocumentType,
    manager?: EntityManager,
  ): Promise<ApplicantDocument | null> {
    const entityManager =
      manager?.getRepository(ApplicantDocument) ?? this.documentRepo;
    const document = await entityManager.findOneBy({
      applicationId,
      documentType: docType,
    });

    return document;
  }

  async uploadPhotoAndSignature(
    applicationId: string,
    files?: {
      photo?: Express.Multer.File[];
      signature?: Express.Multer.File[];
    },
    manager?: EntityManager,
  ): Promise<UploadPhotoSignatureResponseDto> {
    const photoFile = files?.photo?.[0];
    const signatureFile = files?.signature?.[0];

    if (!photoFile || !signatureFile) {
      throw new BadRequestException(
        'Both photo and signature files are required.',
      );
    }

    this.validateImageFile(photoFile, 'Photo');
    this.validateImageFile(signatureFile, 'Signature');

    try {
      const photoDoc = await this.createDocument(
        applicationId,
        photoFile,
        FileCategory.APPLICANT,
        DocumentType.PHOTO, // Make sure PHOTO exists in your DocumentType enum
        manager,
      );

      // 3. Process Signature
      const signatureDoc = await this.createDocument(
        applicationId,
        signatureFile,
        FileCategory.APPLICANT,
        DocumentType.SIGNATURE, // Make sure SIGNATURE exists in your DocumentType enum
        manager,
      );
      
      return {
        applicationId,
        message: 'Photo and signature uploaded successfully',
        photo: this.mapToDetailDto(photoDoc.document, photoDoc.file),
        signature: this.mapToDetailDto(
          signatureDoc.document,
          signatureDoc.file,
        ),
      };
    } catch (error) {
      throw error;
    }
  }

  //==============================================================
  //                    PRIVATE METHODS
  //==============================================================
  private mapToDetailDto(
    doc: ApplicantDocument,
    file: MediaFile,
  ): DocumentDetailDto {
    return {
      documentId: doc.id,
      mediaFileId: doc.mediaFileId,
      documentType: doc.documentType,
      fileName: file.fileName,
      originalFileName: file.originalFileName,
      fileType: file.fileType,
      status: doc.status,
    };
  }

  private validateImageFile(
    file: Express.Multer.File,
    fieldName: string,
  ): void {
    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    const maxSizeBytes = 2 * 1024 * 1024; // 2MB

    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new BadRequestException(
        `${fieldName} must be a valid JPEG or PNG file.`,
      );
    }

    if (file.size > maxSizeBytes) {
      throw new BadRequestException(
        `${fieldName} size exceeds maximum limit of 2MB.`,
      );
    }
  }
}
