import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeatMatrixController } from '@/modules/seat-matrix/controllers/seat-matrix.controller';
import { SeatMatrixService } from '@/modules/seat-matrix/services/seat-matrix.service';
import { SeatQuotaTemplate } from '@/modules/seat-matrix/entities/seat-quota-template.entity';
import { CollegeNomineeConfig } from '@/modules/seat-matrix/entities/college-nominee-config.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { District } from '@/modules/location/entities/district.entity';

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
    ]),
  ],
  controllers: [SeatMatrixController],
  providers: [SeatMatrixService],
  exports: [
    SeatMatrixService,
    // Export repositories so allotment module can use SeatVacancy directly
    TypeOrmModule,
  ],
})
export class SeatMatrixModule {}
