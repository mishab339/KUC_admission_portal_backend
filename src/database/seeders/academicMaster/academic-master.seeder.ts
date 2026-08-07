// import { Seeder, SeederFactoryManager } from 'typeorm-extension';
// import { Logger } from '@nestjs/common';
// import { DataSource, QueryRunner } from 'typeorm';

// import seedConfigs from './academic-config.data.json';
// import { AcademicStream } from '../../../modules/academics/entities/plusTwo/academic-stream.entity';
// import { EducationBoard } from '../../../modules/academics/entities/plusTwo/education-board.entity';
// import { BoardStream } from '../../../modules/academics/entities/plusTwo/board-stream.entity';
// import { BoardSection } from '../../../modules/academics/entities/plusTwo/board-section.entity';
// import { Subject } from '../../../modules/academics/entities/plusTwo/academic-subject.entity';
// import { SectionSubject } from '../../../modules/academics/entities/plusTwo/section-subject.entity';
// // import { EducationalBoard } from '../../../modules/master/entities/educational-board.entity';
// // import { StreamMaster } from '../../../modules/master/entities/stream.entity';
// // import { BoardStreamMapping } from '../../../modules/master/entities/board-stream-mapping.entity';
// // import { BoardStreamSectionConfig } from '../../../modules/master/entities/board-stream-section-config.entity';
// // import { SubjectMaster } from '../../../modules/master/entities/subject.entity';
// // import { BoardsStreamSubjectMapping } from '../../../modules/master/entities/board-stream-subject-mapping.entity';

// interface SubjectConfig {
//   name: string;
//   isLanguage: boolean;
//   totalMark?: number;
//   isOptional?: boolean;
// }

// interface SectionConfigData {
//   sectionName: string;
//   sectionKey: string;
//   displayOrder: number;
//   minSubject: number;
//   maxSubject: number;
//   isRequired: boolean;
//   subjects: SubjectConfig[];
// }

// interface BoardStreamSeederConfig {
//   boardName: string;
//   streamName: string;
//   sections: SectionConfigData[];
// }

// export default class AcademicConfigSeeder implements Seeder {
//   private readonly logger = new Logger(AcademicConfigSeeder.name);

//   public async run(
//     dataSource: DataSource,
//     factoryManager: SeederFactoryManager,
//   ): Promise<any> {
//     const queryRunner = dataSource.createQueryRunner();
//     await queryRunner.connect();
//     await queryRunner.startTransaction();

//     try {
//       this.logger.log('Starting Academic Master Data Seeding from JSON...');
//       const configs = seedConfigs as BoardStreamSeederConfig[];

//       for (const config of configs) {
//         const board = await this.upsertBoard(queryRunner, config.boardName);
//         const stream = await this.upsertStream(queryRunner, config.streamName);
//         const boardStream = await this.upsertBoardStreamMapping(
//           queryRunner,
//           board.id,
//           stream.id,
//         );
//         for (const secData of config.sections) {
//           const sectionConfig = await this.upsertSectionConfig(
//             queryRunner,
//             boardStream.id,
//             secData,
//           );
//           for (const subData of secData.subjects) {
//             const subject = await this.upsertSubject(queryRunner, subData);
//             await this.upsertSubjectMapping(
//               queryRunner,
//               sectionConfig.id,
//               subject.id,
//               subData,
//             );
//           }
//         }
//       }
//       await queryRunner.commitTransaction();
//       this.logger.log('Academic Master Data Seeding completed successfully.');
//     } catch (error) {
//       await queryRunner.rollbackTransaction();
//       this.logger.error('Failed to seed Academic Master Data', error);
//       throw error;
//     } finally {
//       await queryRunner.release();
//     }
//   }
//   private async upsertBoard(
//     queryRunner: QueryRunner,
//     name: string,
//   ): Promise<EducationBoard> {
//     let board = await queryRunner.manager.findOne(EducationBoard, {
//       where: { name },
//     });
//     if (!board) {
//       board = queryRunner.manager.create(EducationBoard, {
//         name,
//         totalSubjects: 6,
//         maxMarks: 1200,
//         isActive: true,
//       });
//       board = await queryRunner.manager.save(board);
//     }
//     return board;
//   }

//   private async upsertStream(
//     queryRunner: QueryRunner,
//     streamName: string,
//   ): Promise<AcademicStream> {
//     let stream = await queryRunner.manager.findOne(AcademicStream, {
//       where: { streamName },
//     });

//     if (!stream) {
//       stream = await queryRunner.manager.create(AcademicStream, {
//         streamName,
//       });
//       stream = await queryRunner.manager.save(stream);
//     }
//     return stream;
//   }

//   private async upsertBoardStreamMapping(
//     queryRunner: QueryRunner,
//     boardId: number,
//     streamId: number,
//   ): Promise<BoardStream> {
//     let boardStream = await queryRunner.manager.findOne(BoardStream, {
//       where: { boardId, streamId },
//     });
//     if (!boardStream) {
//       boardStream = queryRunner.manager.create(BoardStream, {
//         boardId,
//         streamId,
//       });
//       boardStream = await queryRunner.manager.save(boardStream);
//     }
//     return boardStream;
//   }
//   private async upsertSectionConfig(
//     queryRunner: QueryRunner,
//     boardStreamId: number,
//     secData: SectionConfigData,
//   ): Promise<BoardSection> {
//     let sectionConfig = await queryRunner.manager.findOne(BoardSection, {
//       where: { boardStreamId },
//     });

//     if (!sectionConfig) {
//       sectionConfig = queryRunner.manager.create(BoardSection, {
//         boardStreamId,
//         sectionName: secData.sectionName,
//         sectionKey: secData.sectionKey,
//         displayOrder: secData.displayOrder,
//         minSubject: secData.minSubject,
//         maxSubject: secData.maxSubject,
//         isRequired: secData.isRequired,
//       });
//       sectionConfig = await queryRunner.manager.save(sectionConfig);
//     }
//     return sectionConfig;
//   }

//   private async upsertSubject(
//     queryRunner: QueryRunner,
//     subData: SubjectConfig,
//   ): Promise<Subject> {
  
//     let subject = await queryRunner.manager.findOne(Subject, {
//       where: { subjectName: subData.name },
//     });

//     if (!subject) {
//       subject = queryRunner.manager.create(Subject, {
//         subjectName: subData.name,
//         isLanguage: subData.isLanguage ?? false,
//         totalMark: subData.totalMark ?? 100,
//       });
//       subject = await queryRunner.manager.save(subject);
//     }
//     return subject;
//   }

//   private async upsertSubjectMapping(
//     queryRunner: QueryRunner,
//     sectionId: number,
//     subjectId: number,
//     subData: SubjectConfig,
//   ): Promise<void> {
//     const existingMapping = await queryRunner.manager.findOne(
//       SectionSubject,
//       {
//         where: { sectionId, subjectId },
//       },
//     );

//     if (!existingMapping) {
//       const mapping = queryRunner.manager.create(SectionSubject, {
//         sectionId,
//         subjectId,
//         totalMark: subData.totalMark ?? 100,
//         isOptional: subData.isOptional ?? false,
//       });
//       await queryRunner.manager.save(mapping);
//     }
//   }
// }
