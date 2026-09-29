import { DocumentType, FileCategory } from '@/modules/files/enums/file-category.enum';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('media_files')
export class MediaFile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: '200' })
  fileName!: string;

  @Column({ nullable: true })
  originalFileName!: string;

  @Column({
    nullable: true,
  })
  fileType!: string;

  @Column({
    type: 'enum',
    enum: FileCategory,
  })
  category!: FileCategory;

  @Column({
    type: 'enum',
    enum: DocumentType,
    nullable: true,
  })
  documentType?: DocumentType;

  @DeleteDateColumn()
  deletedAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;
}
