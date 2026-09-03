import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateApplicantIndex1735100000001
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE applicant_indices (
        id CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
        applicationId CHAR(36) NOT NULL,
        collegeCourseId CHAR(36) NOT NULL,

        status ENUM(
          'pending',
          'computing',
          'computed',
          'failed'
        ) NOT NULL DEFAULT 'pending',

        totalIndex DECIMAL(7,2) NULL,
        subjectMark DECIMAL(6,2) NULL,
        breakdown JSON NULL,

        isEligible TINYINT(1) NOT NULL DEFAULT 0,
        ineligibilityReason VARCHAR(500) NULL,

        ruleSetVersion VARCHAR(100) NULL,
        errorMessage TEXT NULL,

        attempts INT NOT NULL DEFAULT 0,

        computedAt DATETIME(6) NULL,

        createdAt DATETIME(6)
          NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

        updatedAt DATETIME(6)
          NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
          ON UPDATE CURRENT_TIMESTAMP(6),

        CONSTRAINT UQ_applicant_index_application_course
          UNIQUE (applicationId, collegeCourseId),

        INDEX IDX_applicant_index_college_course_status
          (collegeCourseId, status),

        CONSTRAINT FK_applicant_index_application
          FOREIGN KEY (applicationId)
          REFERENCES applications (id)
          ON DELETE CASCADE,

        CONSTRAINT FK_applicant_index_college_course
          FOREIGN KEY (collegeCourseId)
          REFERENCES college_course (id)
          ON DELETE RESTRICT
      ) ENGINE=InnoDB;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE IF EXISTS applicant_indices;
    `);
  }
}