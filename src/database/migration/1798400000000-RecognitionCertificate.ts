import { MigrationInterface, QueryRunner } from 'typeorm';

export class RecognitionCertificate1798400000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE education_board ADD requires_recognition_certificate tinyint(1) NOT NULL DEFAULT 1',
    );
    await queryRunner.query(
      "UPDATE education_board SET requires_recognition_certificate = 0 WHERE code IN ('KERALA_HSE','VHSE','THSE','CBSE','CISCE','NIOS','KERALA_LITERACY_MISSION','STATE_CENTRAL_EQUIVALENT')",
    );
    await queryRunner.query(
      'ALTER TABLE allotments ADD recognition_review json NULL',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE allotments DROP COLUMN recognition_review',
    );
    await queryRunner.query(
      'ALTER TABLE education_board DROP COLUMN requires_recognition_certificate',
    );
  }
}
