import { MigrationInterface, QueryRunner } from 'typeorm';
export class PermanentAdmissions1799600000000 implements MigrationInterface {
  async up(manager: QueryRunner) {
    await manager.query(`CREATE TABLE admissions (
 id VARCHAR(36) PRIMARY KEY,
 application_id VARCHAR(36) NOT NULL,
 allotment_id VARCHAR(36) NOT NULL UNIQUE,
 college_course_id VARCHAR(36) NOT NULL,
 admission_number VARCHAR(64) NOT NULL UNIQUE,
 admitted_quota VARCHAR(50) NOT NULL,
 admission_date DATETIME NOT NULL,
 verified_by VARCHAR(36) NULL,
 status VARCHAR(32) NOT NULL,
 ended_at DATETIME NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 active_application_id VARCHAR(36) GENERATED ALWAYS AS (CASE WHEN status IN ('ACTIVE','WITHDRAWAL_REQUESTED') THEN application_id ELSE NULL END) STORED UNIQUE,
 INDEX idx_admission_offering_status(college_course_id,status),
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE RESTRICT,
 FOREIGN KEY(allotment_id) REFERENCES allotments(id) ON DELETE RESTRICT,
 FOREIGN KEY(college_course_id) REFERENCES college_courses(id) ON DELETE RESTRICT
 )`);
    try {
      await manager.query(`INSERT INTO admissions
 (id,application_id,allotment_id,college_course_id,admission_number,admitted_quota,admission_date,verified_by,status,ended_at)
 SELECT UUID(),seat.application_id,seat.id,seat.college_course_id,CONCAT('UG-',app.application_no),seat.allotted_quota,
 COALESCE(seat.decision_submitted_at,seat.college_verified_at,seat.created_at),seat.college_verified_by,
 CASE WHEN seat.status='WITHDRAWN' THEN 'WITHDRAWN'
 WHEN seat.status='ADMISSION_CANCELLED' THEN 'CANCELLED'
 WHEN JSON_UNQUOTE(JSON_EXTRACT(seat.withdrawal_request,'$.status'))='WITHDRAWAL_REQUESTED' THEN 'WITHDRAWAL_REQUESTED'
 ELSE 'ACTIVE' END,
 CASE WHEN seat.status IN ('WITHDRAWN','ADMISSION_CANCELLED') THEN seat.updated_at ELSE NULL END
 FROM allotments seat JOIN applications app ON app.id=seat.application_id
 WHERE seat.is_trial=0 AND (seat.status='PERMANENT_ADMITTED' OR
 (seat.status IN ('WITHDRAWN','ADMISSION_CANCELLED') AND JSON_UNQUOTE(JSON_EXTRACT(seat.admission_exit,'$.previousStatus'))='PERMANENT_ADMITTED'))`);
    } catch (error) {
      await manager.query('DROP TABLE admissions');
      throw error;
    }
  }
  async down(manager: QueryRunner) {
    if ((await manager.query('SELECT id FROM admissions LIMIT 1')).length)
      throw new Error('Preserve permanent admission records before rollback');
    await manager.query('DROP TABLE admissions');
  }
}
