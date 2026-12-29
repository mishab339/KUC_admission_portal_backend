import { MigrationInterface, QueryRunner } from 'typeorm';

export class AccountAdmissions1799800000000 implements MigrationInterface {
  async up(manager: QueryRunner) {
    // Do not silently choose between admissions or infer settlement from legacy references.
    const temporarySeats = `SELECT seat.* FROM allotments seat
 JOIN allotment_rounds r ON r.id=seat.round_id
 WHERE seat.is_trial=0 AND r.round_type<>'TRIAL' AND seat.status='TEMPORARY_ADMITTED'
 AND NOT EXISTS (SELECT 1 FROM allotments newer JOIN allotment_rounds later ON later.id=newer.round_id
 WHERE newer.application_id=seat.application_id AND newer.is_trial=0 AND later.round_type<>'TRIAL'
 AND later.round_number>r.round_number)`;
    const conflicts = await manager.query(`SELECT app.user_id FROM (
 SELECT application_id FROM admissions WHERE status IN ('ACTIVE','WITHDRAWAL_REQUESTED')
 UNION ALL SELECT application_id FROM (${temporarySeats}) tempSeats
 ) currentAdmissions JOIN applications app ON app.id=currentAdmissions.application_id
 GROUP BY app.user_id HAVING COUNT(*)>1 LIMIT 1`);
    if (conflicts.length)
      throw new Error(
        'Resolve accounts with multiple active admissions before upgrading.',
      );
    const legacyFees = `SELECT seat.id,seat.application_id,app.user_id,NULLIF(TRIM(seat.fee_transaction_id),'') AS reference_id,seat.fee_paid_at
 FROM allotments seat JOIN applications app ON app.id=seat.application_id
 WHERE seat.is_trial=0 AND (NULLIF(TRIM(seat.fee_transaction_id),'') IS NOT NULL OR seat.fee_paid_at IS NOT NULL)`;
    for (const field of ['user_id', 'reference_id']) {
      const duplicates = await manager.query(
        `SELECT ${field} FROM (${legacyFees}) fees WHERE ${field} IS NOT NULL GROUP BY ${field} HAVING COUNT(*)>1 LIMIT 1`,
      );
      if (duplicates.length)
        throw new Error(
          'Reconcile duplicate legacy fee records before upgrading.',
        );
    }
    await manager.query(`ALTER TABLE admissions
 MODIFY admission_number VARCHAR(64) NULL,
 ADD user_id VARCHAR(36) NULL,
 ADD admission_type VARCHAR(16) NOT NULL DEFAULT 'PERMANENT',
 ADD permanent_admission_date DATETIME NULL`);
    await manager.query(`UPDATE admissions a JOIN applications app ON app.id=a.application_id
 SET a.user_id=app.user_id,a.permanent_admission_date=a.admission_date`);
    await manager.query(`ALTER TABLE admissions MODIFY user_id VARCHAR(36) NOT NULL,
 ADD active_user_id VARCHAR(36) GENERATED ALWAYS AS
 (CASE WHEN status IN ('ACTIVE','WITHDRAWAL_REQUESTED') THEN user_id END) STORED UNIQUE,
 ADD FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE RESTRICT`);
    await manager.query(`INSERT INTO admissions
 (id,user_id,application_id,allotment_id,college_course_id,admission_type,admitted_quota,admission_date,verified_by,status,ended_at)
 SELECT UUID(),app.user_id,s.application_id,s.id,s.college_course_id,'TEMPORARY',s.allotted_quota,
 COALESCE(s.decision_submitted_at,s.college_verified_at,s.created_at),s.college_verified_by,
 CASE WHEN s.status='UPGRADED_RELIEVED' THEN 'UPGRADED' WHEN s.status='WITHDRAWN' THEN 'WITHDRAWN'
 WHEN s.status='ADMISSION_CANCELLED' THEN 'CANCELLED'
 WHEN w.id IS NOT NULL THEN 'WITHDRAWAL_REQUESTED' ELSE 'ACTIVE' END,
 IF(s.status='TEMPORARY_ADMITTED',NULL,s.updated_at)
 FROM ( ${temporarySeats} UNION ALL SELECT oldSeat.* FROM allotments oldSeat WHERE oldSeat.is_trial=0 AND
 (oldSeat.status='UPGRADED_RELIEVED' OR (oldSeat.status IN ('WITHDRAWN','ADMISSION_CANCELLED')
 AND JSON_UNQUOTE(JSON_EXTRACT(oldSeat.admission_exit,'$.previousStatus'))='TEMPORARY_ADMITTED'))) s
 JOIN applications app ON app.id=s.application_id
 LEFT JOIN withdrawal_requests w ON w.allotment_id=s.id AND w.status='PENDING'`);
    await manager.query(`UPDATE withdrawal_requests w JOIN admissions a ON a.allotment_id=w.allotment_id
 SET w.admission_id=a.id WHERE w.admission_id IS NULL`);
    await manager.query(`CREATE TABLE admission_payments (
 id VARCHAR(36) PRIMARY KEY,user_id VARCHAR(36) NOT NULL,application_id VARCHAR(36) NOT NULL,allotment_id VARCHAR(36) NOT NULL,
 amount_paise INT UNSIGNED NULL,status ENUM('DUE','PENDING','PAID','REVIEW','FAILED') NOT NULL,
 transaction_id VARCHAR(128) NULL UNIQUE,paid_at DATETIME NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 current_user_id VARCHAR(36) GENERATED ALWAYS AS (CASE WHEN status <> 'FAILED' THEN user_id END) STORED UNIQUE,
 INDEX fee_history(user_id,created_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE RESTRICT,
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE RESTRICT,
 FOREIGN KEY(allotment_id) REFERENCES allotments(id) ON DELETE RESTRICT)`);
    await manager.query(`INSERT INTO admission_payments(id,user_id,application_id,allotment_id,status,transaction_id,paid_at)
 SELECT UUID(),user_id,application_id,id,'REVIEW',reference_id,fee_paid_at FROM (${legacyFees}) fees`);
    await manager.query(`INSERT INTO admission_payments(id,user_id,application_id,allotment_id,status)
 SELECT UUID(),a.user_id,a.application_id,a.allotment_id,'DUE'
 FROM admissions a LEFT JOIN admission_payments p ON p.user_id=a.user_id
 WHERE a.status IN ('ACTIVE','WITHDRAWAL_REQUESTED') AND p.id IS NULL`);
  }
  async down() {
    throw new Error(
      'Restore the pre-upgrade backup to preserve admission and payment history.',
    );
  }
}
