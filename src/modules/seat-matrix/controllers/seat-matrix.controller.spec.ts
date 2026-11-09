import { Test, TestingModule } from '@nestjs/testing';
import { SeatMatrixController } from './seat-matrix.controller';
import { SeatMatrixService } from '@/modules/seat-matrix/services/seat-matrix.service';

describe('SeatMatrixController', () => {
  let controller: SeatMatrixController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SeatMatrixController],
      providers: [SeatMatrixService],
    }).compile();

    controller = module.get<SeatMatrixController>(SeatMatrixController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
