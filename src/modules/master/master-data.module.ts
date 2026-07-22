import { Module } from '@nestjs/common';
import { MasterDataController } from './master-data.controller';
import { MasterDataService } from './master-data.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DistrictEntity } from './entities/district.entity';
import { StateEntity } from './entities/states.entity';
import { StreamMaster } from './entities/stream.entity';
import { SubjectMaster } from './entities/subject.entity';
import { EducationalBoard } from './entities/educational-board.entity';
import { BoardStreamMapping } from './entities/board-stream-mapping.entity';
import { BoardsStreamSubjectMapping } from './entities/board-stream-subject-mapping.entity';
import { Religion } from './entities/religion.entity';
import { Caste } from './entities/caste.entity';
import { ReservationCategory } from './entities/reservation-category.entity';
import { BoardStreamSectionConfig } from './entities/board-stream-section-config.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DistrictEntity,
      StateEntity,
      StreamMaster,
      SubjectMaster,
      EducationalBoard,
      BoardStreamMapping,
      BoardsStreamSubjectMapping,
      BoardStreamSectionConfig,
      Religion,
      Caste,
      ReservationCategory,
    ]),
  ],
  controllers: [MasterDataController],
  providers: [MasterDataService],
  exports: [MasterDataService],
})
export class MasterDataModule {}
