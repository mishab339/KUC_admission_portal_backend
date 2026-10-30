import { Test, TestingModule } from '@nestjs/testing';
import { AllotmentController } from './allotment.controller';
import { AllotmentService } from './allotment.service';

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
