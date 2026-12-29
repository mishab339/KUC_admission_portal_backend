import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { AcademicStream } from '@/modules/academics/entities/plusTwo/academic-stream.entity';
import { BoardStream } from '@/modules/academics/entities/plusTwo/board-stream.entity';
import { Section } from '@/modules/academics/entities/plusTwo/section.entity';
import { BoardSection } from '@/modules/academics/entities/plusTwo/board-section.entity';
import { Subject } from '@/modules/academics/entities/plusTwo/academic-subject.entity';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';

// Starter choices only. Review the accepted subjects in the academic admin screen.
const streamSubjects = {
  SCIENCE: ['PHY', 'CHEM', 'MATH', 'BIO', 'CS', 'STAT', 'ELEC', 'GEOL', 'IP'],
  COMMERCE: ['ACC', 'BST', 'ECO', 'CA', 'MATH', 'STAT', 'IP'],
  HUMANITIES: [
    'HIST',
    'GEO',
    'POL_SCI',
    'ECO',
    'SOC',
    'PSY',
    'PHIL',
    'JOUR',
    'MATH',
  ],
};
const additionalLanguages = [
  'MAL',
  'HIN',
  'ARA',
  'SAN',
  'KAN',
  'TAM',
  'URD',
  'FRE',
  'GER',
  'RUS',
  'SYR',
  'LAT',
];

export default class QualifyingBoardSeeder implements Seeder {
  async run(dataSource: DataSource) {
    await dataSource.transaction(async (manager) => {
      const subjects = new Map(
        (await manager.find(Subject)).map((subject) => [
          subject.subjectCode,
          subject.id,
        ]),
      );
      for (const boardCode of ['KERALA_HSE', 'CBSE', 'CISCE', 'VHSE']) {
        const board = await manager.findOneOrFail(EducationBoard, {
          where: { code: boardCode },
          lock: { mode: 'pessimistic_write' },
        });
        const boardId = board.id;
        if (
          (await manager.existsBy(BoardStream, { boardId })) ||
          (await manager.existsBy(BoardSection, { boardId }))
        )
          continue;

        const isKeralaBoard =
          boardCode === 'KERALA_HSE' || boardCode === 'VHSE';
        const maximum = isKeralaBoard ? 200 : 100;
        const count = isKeralaBoard ? 6 : boardCode === 'CISCE' ? 4 : 5;
        if (
          board.totalSubjects !== count ||
          board.maxMarks !== count * maximum
        ) {
          console.warn(
            'Review custom qualifying total before mapping ' + boardCode,
          );
          continue;
        }

        async function addSection(
          code: string,
          choices: string[],
          required: number,
          boardStreamId: number | null = null,
        ) {
          const section = await manager.findOneByOrFail(Section, { code });
          const mapping = await manager.save(
            BoardSection,
            manager.create(BoardSection, {
              boardId,
              boardStreamId,
              sectionId: section.id,
              displayOrder:
                code === 'ENGLISH'
                  ? 1
                  : code === 'ELECTIVE'
                    ? 10
                    : section.displayOrder,
              minSubject: required,
              maxSubject: required,
              isRequired: true,
              isSelectable: choices.length > required,
            }),
          );
          const slots = choices.map((subjectCode) => {
            const subjectId = subjects.get(subjectCode);
            if (!subjectId) throw new Error('Missing subject ' + subjectCode);
            return manager.create(SectionSubject, {
              boardSectionId: mapping.id,
              subjectId,
              totalMark: maximum,
              isCompulsory: choices.length === required,
              includeInQualifyingTotal: true,
            });
          });
          await manager.save(SectionSubject, slots);
        }

        await addSection('ENGLISH', ['ENG'], 1);
        if (boardCode === 'KERALA_HSE')
          await addSection('ADDITIONAL_LANGUAGE', additionalLanguages, 1);
        if (boardCode === 'VHSE') {
          await addSection('ENTREPRENEURSHIP', ['ENTREPRENEURSHIP'], 1);
          await addSection(
            'VOCATIONAL_THEORY',
            ['VOCATIONAL_THEORY', 'COSTUME_DESIGN', 'TRAVEL', 'CATER'],
            1,
          );
        }
        for (const [code, choices] of Object.entries(streamSubjects)) {
          const stream = await manager.findOneByOrFail(AcademicStream, {
            code,
          });
          const mapping = await manager.save(
            BoardStream,
            manager.create(BoardStream, { boardId, streamId: stream.id }),
          );
          const electiveCount =
            boardCode === 'VHSE' || boardCode === 'CISCE' ? 3 : 4;
          await addSection('ELECTIVE', choices, electiveCount, mapping.id);
        }
      }
    });
  }
}
