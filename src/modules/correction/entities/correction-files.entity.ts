import { Entity, ManyToOne, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CorrectionRequest } from './correction-request.entity';
import { MediaFile } from '../../files/entities/file.entity';
import { CorrectionRequestAttachments } from './correction-request-file.entity';

@Entity('correction_files')
export class CorrectionFile {
  @PrimaryGeneratedColumn()
  id!: string;

  @ManyToOne(() => CorrectionRequest)
  correction!: CorrectionRequest;

  @OneToOne(() => CorrectionRequestAttachments)
  file!: CorrectionRequestAttachments;
}
