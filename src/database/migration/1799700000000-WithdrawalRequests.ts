import { MigrationInterface, QueryRunner } from 'typeorm';

export class WithdrawalRequests1799700000000 implements MigrationInterface {
  async up(manager: QueryRunner) {
    const rows =
      await manager.query(`SELECT a.id AS allotmentId,a.application_id AS applicationId,a.withdrawal_request AS payload,ad.id AS admissionId
 FROM allotments a LEFT JOIN admissions ad ON ad.allotment_id=a.id
 WHERE a.withdrawal_request IS NOT NULL ORDER BY a.created_at,a.id`);
    const originals = new Map<string, string>();
    await manager.query(`CREATE TABLE withdrawal_requests (
 id VARCHAR(36) PRIMARY KEY,
 application_id VARCHAR(36) NOT NULL,
 original_allotment_id VARCHAR(36) NOT NULL,
 allotment_id VARCHAR(36) NOT NULL,
 admission_id VARCHAR(36) NULL,
 status ENUM('PENDING','REJECTED','APPROVED','CANCELLED') NOT NULL,
 reason VARCHAR(1000) NOT NULL,
 requested_by VARCHAR(36) NOT NULL,
 requested_at DATETIME(3) NOT NULL,
 reviewed_by VARCHAR(36) NULL,
 reviewed_at DATETIME(3) NULL,
 remarks VARCHAR(1000) NULL,
 dues_cleared BOOLEAN NULL,
 created_at DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6) NOT NULL,
 updated_at DATETIME(6) DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 pending_application_id VARCHAR(36) GENERATED ALWAYS AS (CASE WHEN status='PENDING' THEN application_id ELSE NULL END) STORED UNIQUE,
 INDEX withdrawal_queue(status,allotment_id),
 FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE RESTRICT,
 FOREIGN KEY(original_allotment_id) REFERENCES allotments(id) ON DELETE RESTRICT,
 FOREIGN KEY(allotment_id) REFERENCES allotments(id) ON DELETE RESTRICT,
 FOREIGN KEY(admission_id) REFERENCES admissions(id) ON DELETE RESTRICT
 )`);
    try {
      for (const row of rows) {
        const request =
          typeof row.payload === 'string'
            ? JSON.parse(row.payload)
            : row.payload;
        if (request === null) continue;
        const status =
          request.status === 'WITHDRAWAL_REQUESTED'
            ? 'PENDING'
            : request.status;
        if (
          !request.id ||
          !request.requestedBy ||
          !request.reason ||
          !request.requestedAt ||
          !['PENDING', 'REJECTED', 'APPROVED', 'CANCELLED'].includes(status)
        )
          throw new Error('Invalid withdrawal on allotment ' + row.allotmentId);
        const original = originals.get(request.id);
        if (original) {
          if (original !== row.applicationId)
            throw new Error(
              'Conflicting application for withdrawal ' + request.id,
            );
          await manager.query(
            'UPDATE withdrawal_requests SET allotment_id=?,admission_id=?,status=?,reviewed_by=?,reviewed_at=?,remarks=?,dues_cleared=? WHERE id=?',
            [
              row.allotmentId,
              row.admissionId,
              status,
              request.reviewedBy ?? null,
              request.reviewedAt ? new Date(request.reviewedAt) : null,
              request.remarks ?? null,
              request.duesCleared ?? null,
              request.id,
            ],
          );
          continue;
        }
        originals.set(request.id, row.applicationId);
        await manager.query(
          `INSERT INTO withdrawal_requests
 (id,application_id,original_allotment_id,allotment_id,admission_id,status,reason,requested_by,requested_at,reviewed_by,reviewed_at,remarks,dues_cleared)
 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            request.id,
            row.applicationId,
            row.allotmentId,
            row.allotmentId,
            row.admissionId,
            status,
            request.reason,
            request.requestedBy,
            new Date(request.requestedAt),
            request.reviewedBy ?? null,
            request.reviewedAt ? new Date(request.reviewedAt) : null,
            request.remarks ?? null,
            request.duesCleared ?? null,
          ],
        );
      }
    } catch (error) {
      await manager.query('DROP TABLE withdrawal_requests');
      throw error;
    }
    await manager.query(
      'ALTER TABLE allotments DROP COLUMN withdrawal_request',
    );
  }
  async down(manager: QueryRunner) {
    const rows = await manager.query(
      'SELECT id FROM withdrawal_requests LIMIT 1',
    );
    if (rows.length) throw new Error('Cannot discard withdrawal history');
    await manager.query(
      'ALTER TABLE allotments ADD withdrawal_request JSON NULL',
    );
    await manager.query('DROP TABLE withdrawal_requests');
  }
}
