import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeatMatrixController } from '@/modules/seat-matrix/controllers/seat-matrix.controller';
import { SeatMatrixService } from '@/modules/seat-matrix/services/seat-matrix.service';
import { SeatQuotaTemplate } from '@/modules/seat-matrix/entities/seat-rule-template-k/seat-quota-template.entity';
import { CollegeNomineeConfig } from '@/modules/seat-matrix/entities/college-nominee-config.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { District } from '@/modules/location/entities/district.entity';
import { SeatMatrixTwo } from '@/modules/seat-matrix/entities/seat-matrces.entity';
import { SeatRuleService } from '@/modules/seat-matrix/services/seat-rule.service';
import { RoundVacancyService } from '@/modules/seat-matrix/services/round-vaccancy.service';
import { SeatRuleTemplateEntity } from '@/modules/seat-matrix/entities/seat-rule-template-a/seat-rule-template.entity.ts';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { RoundSeatVacancy } from '@/modules/seat-matrix/entities/allotment/round-vacancy-seat-matrix.entity';
import { RoundSeatVacancyItem } from '@/modules/seat-matrix/entities/allotment/round-vacancy-seat-matrix-item.entity';
import { SeatRuleController } from '@/modules/seat-matrix/controllers/seat-rule.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SeatQuotaTemplate,
      CollegeNomineeConfig,
      SeatMatrix,
      SeatVacancy,
      // Needed by the generation service to read college metadata
      CollegeCourse,
      College,
      District,
      SeatMatrixTwo,
      SeatRuleTemplateEntity,
      AllotmentRound,
      RoundSeatVacancy,
      RoundSeatVacancyItem
    ]),
  ],
  controllers: [SeatMatrixController,SeatRuleController],
  providers: [SeatMatrixService,SeatRuleService,RoundVacancyService,SeatRuleService],
  exports: [
    SeatMatrixService,
    // Export repositories so allotment module can use SeatVacancy directly
    TypeOrmModule,
  ],
})
export class SeatMatrixModule {}
