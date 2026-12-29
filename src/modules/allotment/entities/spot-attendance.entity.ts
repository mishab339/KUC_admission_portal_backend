import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('spot_attendance')
export class SpotAttendance {
  @PrimaryColumn({ name: 'round_id', type: 'uuid' }) roundId!: string;
  @PrimaryColumn({ name: 'college_course_id', type: 'uuid' })
  collegeCourseId!: string;
  @PrimaryColumn({ name: 'application_id', type: 'uuid' })
  applicationId!: string;
  @Column({ name: 'rank_list_run_id', type: 'uuid' }) rankListRunId!: string;
  @Column({ name: 'marked_by', type: 'uuid' }) markedBy!: string;
  @Column({ name: 'marked_at', type: 'datetime' }) markedAt!: Date;
  @Column({ name: 'present', type: 'boolean' }) present!: boolean;
  @Column({ name: 'confirmed_by', type: 'uuid', nullable: true }) confirmedBy!:
    string | null;
  @Column({ name: 'confirmed_at', type: 'datetime', nullable: true })
  confirmedAt!: Date | null;
}
