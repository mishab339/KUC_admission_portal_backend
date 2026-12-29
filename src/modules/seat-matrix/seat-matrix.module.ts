import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeatMatrixController } from '@/modules/seat-matrix/controllers/seat-matrix.controller';
import { SeatMatrixService } from '@/modules/seat-matrix/services/seat-matrix.service';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { District } from '@/modules/location/entities/district.entity';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { CollegeCategorySeatDistribution } from '@/modules/seat-matrix/entities/college-category-seat-distribution.entity';
import { CollegeCategorySeatDistributionService } from '@/modules/seat-matrix/services/college-category-seat-distribution.service';
import { GlobalStatutoryQuotaController } from '@/modules/seat-matrix/controllers/global-statutory-quota.controller';
import { CollegeCategorySeatDistributionController } from '@/modules/seat-matrix/controllers/college-category-seat-distribution.controller';
import { GlobalStatutoryService } from '@/modules/seat-matrix/services/global-statutory-quota.service';
import { GlobalStatutoryQuota } from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import { SeatCapacityConfigService } from '@/modules/seat-matrix/services/seat-capacity-config.service';
import { SeatCapacityConfigController } from '@/modules/seat-matrix/controllers/seat-capacity-config.controller';
import { SeatCapacityConfig } from '@/modules/seat-matrix/entities/college-course-capacity-config.entity';
import { SeatVacancyController } from '@/modules/seat-matrix/controllers/seat-vacancy.controller';
import { SeatVacancyService } from '@/modules/seat-matrix/services/seat-vacancy.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SeatMatrix,
      SeatVacancy,
      // Needed by the generation service to read college metadata
      CollegeCourse,
      College,
      District,
      AllotmentRound,
      CollegeCategorySeatDistribution,
      GlobalStatutoryQuota,
      SeatCapacityConfig,
      Nominee,
    ]),
  ],
  controllers: [
    SeatMatrixController,
    GlobalStatutoryQuotaController,
    CollegeCategorySeatDistributionController,
    SeatCapacityConfigController,
    SeatVacancyController,
  ],
  providers: [
    SeatMatrixService,
    CollegeCategorySeatDistributionService,
    GlobalStatutoryService,
    SeatCapacityConfigService,
    SeatVacancyService,
  ],
  exports: [
    SeatMatrixService,
    SeatVacancyService,
    // Export repositories so allotment module can use SeatVacancy directly
    TypeOrmModule,
  ],
})
export class SeatMatrixModule {}
