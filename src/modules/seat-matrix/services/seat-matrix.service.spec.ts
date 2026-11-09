import { SeatMatrixService } from '@/modules/seat-matrix/services/seat-matrix.service';
import { Test, TestingModule } from '@nestjs/testing';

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
