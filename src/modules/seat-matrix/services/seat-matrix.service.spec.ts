import { Test, TestingModule } from '@nestjs/testing';
import { SeatMatrixService } from '../seat-matrix.service';

describe('SeatMatrixService', () => {
  let service: SeatMatrixService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SeatMatrixService],
    }).compile();

    service = module.get<SeatMatrixService>(SeatMatrixService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
