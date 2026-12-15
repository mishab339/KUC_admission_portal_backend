import { Test, TestingModule } from '@nestjs/testing';
import { AllotmentService } from '@/modules/allotment/services/allotment.gemini.service';
import { AllotmentController } from '@/modules/allotment/controllers/allotment.controller';

describe('AllotmentController', () => {
  let controller: AllotmentController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AllotmentController],
      providers: [AllotmentService],
    }).compile();

    controller = module.get<AllotmentController>(AllotmentController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
