// src/database/seeds/academic-master.seed.ts
import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { StreamMaster } from '../../../modules/master/entities/stream.entity';
import { SubjectMaster } from '../../../modules/master/entities/subject.entity';
import { BoardStreamMapping } from '../../../modules/master/entities/board-stream-mapping.entity';
import { BoardsStreamSubjectMapping, SubjectPart } from '../../../modules/master/entities/board-stream-subject-mapping.entity';
import { EducationalBoard } from '../../../modules/master/entities/educational-board.entity';

export default class AcademicMasterSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Seed Educational Boards
      const boardRepo = queryRunner.manager.getRepository(EducationalBoard);
      const boardsData = [
        { name: 'HSE Kerala', totalSubjects: 6, isActive: true },
        { name: 'CBSE India', totalSubjects: 5, isActive: true },
        { name: 'ICSE India', totalSubjects: 5, isActive: true }
      ];
      
      const savedBoards: Record<string, EducationalBoard> = {};
      for (const b of boardsData) {
        let board = await boardRepo.findOneBy({ name: b.name });
        if (!board) {
          board = boardRepo.create(b);
          board = await boardRepo.save(board);
        }
        savedBoards[b.name] = board;
      }

      // 2. Seed Stream Master
      const streamRepo = queryRunner.manager.getRepository(StreamMaster);
      const streamsData = [{ streamName: 'Science' }, { streamName: 'Commerce' }, { streamName: 'Humanities' }];
      
      const savedStreams: Record<string, StreamMaster> = {};
      for (const s of streamsData) {
        let stream = await streamRepo.findOneBy({ streamName: s.streamName });
        if (!stream) {
          stream = streamRepo.create(s);
          stream = await streamRepo.save(stream);
        }
        savedStreams[s.streamName] = stream;
      }

      // 3. Seed Subject Master
      const subjectRepo = queryRunner.manager.getRepository(SubjectMaster);
      const subjectsData = [
        { subjectName: 'English', isLanguage: true, totalMark: 100.00 },
        { subjectName: 'Malayalam', isLanguage: true, totalMark: 100.00 },
        { subjectName: 'Physics', isLanguage: false, totalMark: 100.00 },
        { subjectName: 'Chemistry', isLanguage: false, totalMark: 100.00 },
        { subjectName: 'Mathematics', isLanguage: false, totalMark: 100.00 },
        { subjectName: 'Accountancy', isLanguage: false, totalMark: 100.00 },
        { subjectName: 'Economics', isLanguage: false, totalMark: 100.00 }
      ];

      const savedSubjects: Record<string, SubjectMaster> = {};
      for (const sub of subjectsData) {
        let subject = await subjectRepo.findOneBy({ subjectName: sub.subjectName });
        if (!subject) {
          subject = subjectRepo.create(sub);
          subject = await subjectRepo.save(subject);
        }
        savedSubjects[sub.subjectName] = subject;
      }

      // 4. Construct Board-Stream Mapping (Dynamic Intersect Tables)
      const bsmRepo = queryRunner.manager.getRepository(BoardStreamMapping);
      const bssmRepo = queryRunner.manager.getRepository(BoardsStreamSubjectMapping);

      // Example Configuration Matrix: HSE Kerala -> Science
      const hseKerala = savedBoards['HSE Kerala'];
      const scienceStream = savedStreams['Science'];

      if (hseKerala && scienceStream) {
        let hseScienceMap = await bsmRepo.findOneBy({
          boardId: hseKerala.id,
          streamId: scienceStream.id
        });

        if (!hseScienceMap) {
          hseScienceMap = bsmRepo.create({
            boardId: hseKerala.id,
            streamId: scienceStream.id
          });
          hseScienceMap = await bsmRepo.save(hseScienceMap);
        }

        // 5. Construct Board-Stream-Subject Mappings for HSE Kerala Science
        const hseScienceSubjects = [
          { name: 'English', part: SubjectPart.PART_1, opt: false },
          { name: 'Malayalam', part: SubjectPart.PART_2, opt: false },
          { name: 'Physics', part: SubjectPart.PART_3, opt: false },
          { name: 'Chemistry', part: SubjectPart.PART_3, opt: false },
          { name: 'Mathematics', part: SubjectPart.PART_3, opt: false }
        ];

        for (const subConfig of hseScienceSubjects) {
          const targetSub = savedSubjects[subConfig.name];
          if (targetSub) {
            const exists = await bssmRepo.findOneBy({
              boardStreamId: hseScienceMap.id,
              subjectId: targetSub.id
            });

            if (!exists) {
              await bssmRepo.save(
                bssmRepo.create({
                  boardStreamId: hseScienceMap.id,
                  subjectId: targetSub.id,
                  partNumber: subConfig.part,
                  totalMark: targetSub.totalMark,
                  isOptional: subConfig.opt
                })
              );
            }
          }
        }
      }

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }
}