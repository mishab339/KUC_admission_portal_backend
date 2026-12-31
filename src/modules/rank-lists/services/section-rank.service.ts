import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';

@Injectable()
export class SectionRankService {
  constructor(private readonly dataSource: DataSource) {}
  offerings() {
    return this.dataSource
      .createQueryBuilder(CollegeCourse, 'mapping')
      .innerJoin('mapping.college', 'college')
      .innerJoin('mapping.course', 'course')
      .select('mapping.id', 'id')
      .addSelect('mapping.collegeId', 'collegeId')
      .addSelect('college.collegeName', 'collegeName')
      .addSelect('course.courseName', 'courseName')
      .addSelect('mapping.category', 'category')
      .orderBy('college.collegeName')
      .addOrderBy('course.courseName')
      .getRawMany();
  }

  async entries(
    collegeCourseId: string,
    page: number,
    search: string,
    runId?: string,
    manager: EntityManager = this.dataSource.manager,
  ) {
    if (
      page < 1 ||
      page > 1000000 ||
      typeof search !== 'string' ||
      search.length > 120
    )
      throw new BadRequestException('Invalid rank list filters');
    const fields = runId
      ? `entry.student_name AS studentName, entry.rank_general AS rankGeneral, category.code AS categoryCode,
 categoryEntry.category_rank AS categoryRank, entry.index_total AS indexTotal`
      : `profile.full_name AS studentName, score.subject_mark AS subjectMark, academic.english_mark AS englishMark,
 score.total_index AS indexTotal`;
    const source = runId
      ? `FROM general_rank_list entry
 JOIN applications application ON application.id=entry.application_id
 LEFT JOIN reservation_categories category ON category.id=entry.reservation_category_id
 LEFT JOIN category_rank_list categoryEntry ON categoryEntry.category_rank_list_run_id=entry.rank_list_run_id
 AND categoryEntry.application_id=entry.application_id
 WHERE entry.college_course_id=? AND entry.rank_list_run_id=?`
      : `FROM applicant_options choice
 JOIN applications application ON application.id=choice.application_id
 JOIN applicant_indices score ON score.applicant_option_id=choice.id
 LEFT JOIN applicant_profile profile ON profile.application_id=application.id
 LEFT JOIN applicant_academic academic ON academic.application_id=application.id AND academic.level_type='12TH'
 WHERE choice.college_course_id=? AND choice.is_active=1 AND choice.deleted_at IS NULL
 AND application.status IN ('1','2','SUBMITTED','VERIFIED') AND application.is_locked=1
 AND application.is_application_fee_paid=1 AND application.submitted_at IS NOT NULL
 AND score.status='computed' AND score.is_eligible=1`;
    const parameters = runId ? [collegeCourseId, runId] : [collegeCourseId];
    const name = runId ? 'entry.student_name' : 'profile.full_name';
    let filtered = source;
    if (search.trim()) {
      filtered +=
        ' AND (application.application_no LIKE ? OR ' + name + ' LIKE ?)';
      const pattern = '%' + search.trim() + '%';
      parameters.push(pattern, pattern);
    }
    const order = runId
      ? 'entry.rank_general, application.application_no'
      : 'application.application_no';
    const [count] = await manager.query(
      'SELECT COUNT(*) AS total ' + filtered,
      parameters,
    );
    const data = await manager.query(
      'SELECT application.application_no AS applicationNumber, ' +
        fields +
        ' ' +
        filtered +
        ' ORDER BY ' +
        order +
        ' LIMIT 10 OFFSET ?',
      [...parameters, (page - 1) * 10],
    );
    return { data, total: Number(count.total), totalPages: Math.ceil(Number(count.total) / 10) };
  }
}
