import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateApplicantOptionAndIndex1735100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ---- applicant_options -------------------------------------------------
    await queryRunner.query(`
      CREATE TABLE applicant_options (
        id CHAR(36) NOT NULL DEFAULT (UUID()) PRIMARY KEY,
        applicationId CHAR(36) NOT NULL,
        collegeCourseId CHAR(36) NOT NULL,
        priority INT NOT NULL,
        isActive TINYINT(1) NOT NULL DEFAULT 1,
        -- Generated column: NULL when inactive, so the unique index below
        -- only ever constrains active rows (MySQL allows unlimited NULLs
        -- in a unique index — this is our stand-in for a partial index).
        priorityIfActive INT GENERATED ALWAYS AS (CASE WHEN isActive = 1 THEN priority_number ELSE NULL END) STORED,
        createdBy CHAR(36) NULL,
        updatedBy CHAR(36) NULL,
        createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
        updatedAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
        CONSTRAINT UQ_applicant_option_application_course UNIQUE (applicationId, collegeCourseId),
        CONSTRAINT UQ_applicant_option_active_priority UNIQUE (applicationId, priorityIfActive),
        INDEX IDX_applicant_option_application (applicationId),
        INDEX IDX_applicant_option_college_course (collegeCourseId),
        CONSTRAINT FK_applicant_option_application FOREIGN KEY (applicationId)
          REFERENCES applications (id) ON DELETE CASCADE,      -- ADJUST table name if different
        CONSTRAINT FK_applicant_option_college_course FOREIGN KEY (collegeCourseId)
          REFERENCES college_course (id) ON DELETE RESTRICT     -- ADJUST table name if different
      ) ENGINE=InnoDB;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS applicant_options`);
  }
}
