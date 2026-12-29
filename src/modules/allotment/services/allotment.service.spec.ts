import { Test, TestingModule } from '@nestjs/testing';
import { AllotmentService } from './allotment.gemini.service';

describe('AllotmentService', () => {
  let service: AllotmentService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AllotmentService],
    }).compile();

    service = module.get<AllotmentService>(AllotmentService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
