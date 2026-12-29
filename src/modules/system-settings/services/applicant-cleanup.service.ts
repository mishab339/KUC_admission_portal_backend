import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { createHash } from 'node:crypto';
import { compare } from 'bcrypt';
import { admissionsAreClosed } from '@/modules/admission/services/admission-closure';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { CollegeQuotaList } from '@/modules/admission/entities/college-quota-list.entity';
import { User } from '@/modules/users/entities/user.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import { BackupService } from './backup.service';

interface AccountRow {
  accountId: string;
  applicationId: string | null;
  protectedHistory: number;
}

@Injectable()
export class ApplicantCleanupService {
  constructor(private readonly database: DataSource, private readonly backups: BackupService) {}

  private async candidates(manager: EntityManager) {
    // Inspect all applications, including soft-deleted and withdrawn records.
    const rows: AccountRow[] = await manager.query(`
      SELECT u.id AS accountId, a.id AS applicationId,
        CASE WHEN a.status IN ('ADMITTED', ?)
          OR EXISTS (SELECT 1 FROM admission_payments fee WHERE fee.user_id = u.id)
          OR EXISTS (SELECT 1 FROM admissions h WHERE h.application_id = a.id)
          OR EXISTS (SELECT 1 FROM withdrawal_requests w WHERE w.application_id = a.id)
          OR EXISTS (SELECT 1 FROM transfer_certificates t WHERE t.application_id = a.id)
          OR EXISTS (SELECT 1 FROM allotments r WHERE r.application_id = a.id AND (
            r.status NOT IN ('ALLOTTED','CANCELLED_NON_REPORTING','REJECTED_VERIFICATION')
            OR r.decision_submitted_at IS NOT NULL OR r.admission_exit IS NOT NULL
            OR EXISTS (SELECT 1 FROM course_conduct_certificates c WHERE c.allotment_id = r.id)
          ))
        THEN 1 ELSE 0 END AS protectedHistory
      FROM users u LEFT JOIN applications a ON a.user_id = u.id
      WHERE u.role = ? ORDER BY u.id, a.id
    `, [String(ApplicationStatus.ADMITTED), UserRole.APPLICANT]);

    const preserved = new Set(rows.filter(row => Number(row.protectedHistory) === 1).map(row => row.accountId));
    const eligible = rows.filter(row => !preserved.has(row.accountId));
    const accountIds = [...new Set(eligible.map(row => row.accountId))];
    const applicationIds = eligible.flatMap(row => row.applicationId ? [row.applicationId] : []);
    const preview = {
      accounts: accountIds.length, applications: applicationIds.length, preserved: preserved.size,
      fingerprint: createHash('sha256').update(JSON.stringify(eligible)).digest('hex'),
    };
    return { preview, accountIds, applicationIds };
  }

  async preview() {
    return (await this.candidates(this.database.manager)).preview;
  }

  async clear(adminId: string, password: string, fingerprint: string) {
    const admin = await this.database.getRepository(User).findOneBy({
      id: adminId, role: UserRole.ADMIN, status: UserStatus.ACTIVE, deletedAt: IsNull(),
    });
    if (!admin || !(await compare(password, admin.password)))
      throw new ForbiddenException('Administrator password verification failed');

    return this.database.transaction('SERIALIZABLE', async manager => {
      if (!(await admissionsAreClosed(manager))) throw new ConflictException('Close admissions first');
      const { preview, accountIds, applicationIds } = await this.candidates(manager);
      if (!accountIds.length || fingerprint !== preview.fingerprint)
        throw new ConflictException('The applicant list changed. Refresh the preview.');
      const unsafeTables = await manager.query(
        "SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' AND ENGINE <> 'InnoDB' LIMIT 1",
      );
      if (unsafeTables.length) throw new ConflictException('Cleanup requires transactional InnoDB tables');
      const backup = await this.backups.create();
      const removed = new Set(applicationIds);
      const lists = await manager.find(CollegeQuotaList);
      for (const list of lists) {
        const entries = list.entries.filter(entry => !removed.has(entry.applicationId));
        if (entries.length !== list.entries.length)
          await manager.update(CollegeQuotaList, list.id, { entries });
      }
      for (let start = 0; start < applicationIds.length; start += 500) {
        await this.removeApplications(manager, applicationIds.slice(start, start + 500));
      }
      for (let start = 0; start < accountIds.length; start += 500) {
        const ids = accountIds.slice(start, start + 500);
        await manager.query('DELETE FROM notification_user_map WHERE user_id IN (?)', [ids]);
        const result = await manager.query('DELETE FROM users WHERE role = ? AND id IN (?)', [UserRole.APPLICANT, ids]);
        if (result.affectedRows !== ids.length) throw new ConflictException('Account count changed');
      }
      return { ...preview, backup: backup.filename };
    });
  }

  private async removeApplications(manager: EntityManager, ids: string[]) {
    // Fixed child-first order. Never disable foreign keys or truncate shared tables.
    const statements = [
      'DELETE f FROM correction_request_attachments f JOIN correction_request_messages m ON m.id = f.message_id JOIN correction_requests r ON r.id = m.correction_request_id WHERE r.application_id IN (?)',
      'DELETE m FROM correction_request_messages m JOIN correction_requests r ON r.id = m.correction_request_id WHERE r.application_id IN (?)',
      'DELETE i FROM defect_memo_items i JOIN defect_memos d ON d.id = i.defect_memo_id WHERE d.application_id IN (?)',
      'DELETE i FROM applicant_indices i JOIN applicant_options o ON o.id = i.applicant_option_id WHERE o.application_id IN (?)',
      'DELETE m FROM applicant_subject_marks m JOIN applicant_academic a ON a.id = m.academic_summary_id WHERE a.application_id IN (?)',
    ];
    for (const sql of statements) await manager.query(sql, [ids]);
    const tables = [
      'correction_requests', 'option_change_requests', 'defect_memos', 'allotment_memos',
      'spot_attendance', 'allotments', 'category_rank_list', 'general_rank_list',
      'applicant_options', 'applicant_documents', 'applicant_reservation',
      'applicant_academic', 'applicant_profile', 'application_payments',
    ];
    for (const table of tables)
      await manager.query('DELETE FROM ' + table + ' WHERE application_id IN (?)', [ids]);
    const result = await manager.query('DELETE FROM applications WHERE id IN (?)', [ids]);
    if (result.affectedRows !== ids.length) throw new ConflictException('Application count changed');
  }
}
