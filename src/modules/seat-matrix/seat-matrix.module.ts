import { Module } from '@nestjs/common';
import { SeatMatrixService } from './seat-matrix.service';
import { SeatMatrixController } from './seat-matrix.controller';

@Module({
  controllers: [SeatMatrixController],
  providers: [SeatMatrixService],
})
export class SeatMatrixModule {}
