import { MigrationInterface, QueryRunner } from 'typeorm';
export class CourseConductCertificate1799500000000 implements MigrationInterface {
  async up(manager: QueryRunner) {
    await manager.query(
      "ALTER TABLE official_document_audits MODIFY document_type ENUM('ALLOTMENT_MEMO','DEFECT_MEMO','TRANSFER_CERTIFICATE','COURSE_CONDUCT_CERTIFICATE') NOT NULL",
    );
    await manager.query(
      'ALTER TABLE transfer_certificates MODIFY conduct_and_character VARCHAR(100) NULL DEFAULT NULL',
    );
    await manager.query(`CREATE TABLE course_conduct_certificates (
 id varchar(36) PRIMARY KEY, allotment_id varchar(36) NOT NULL,
 status varchar(20) NOT NULL DEFAULT 'REQUESTED', certificate_number varchar(80) UNIQUE,
 issued_at datetime NULL, issued_by varchar(36), snapshot_data JSON, document_hash varchar(64),
 file_id varchar(36), revoked_reason varchar(500), created_at datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 INDEX idx_conduct_admission(allotment_id,status),
 FOREIGN KEY(allotment_id) REFERENCES allotments(id) ON DELETE RESTRICT,
 FOREIGN KEY(file_id) REFERENCES media_files(id) ON DELETE SET NULL)`);
  }
  async down(manager: QueryRunner) {
    if (
      (
        await manager.query(
          'SELECT id FROM course_conduct_certificates LIMIT 1',
        )
      ).length
    )
      throw new Error('Preserve CC records before rollback');
    await manager.query('DROP TABLE course_conduct_certificates');
    await manager.query(
      "ALTER TABLE official_document_audits MODIFY document_type ENUM('ALLOTMENT_MEMO','DEFECT_MEMO','TRANSFER_CERTIFICATE') NOT NULL",
    );
    await manager.query(
      "ALTER TABLE transfer_certificates ALTER COLUMN conduct_and_character SET DEFAULT 'Good'",
    );
  }
}
