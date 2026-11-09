import { Test, TestingModule } from '@nestjs/testing';

import { ApplicantOptionService } from '@/modules/applicant-option/services/applicant-option.service';
import { ApplicantOptionController } from '@/modules/applicant-option/controllers/applicant-option.controller';

describe('ApplicantOptionController', () => {
  let controller: ApplicantOptionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ApplicantOptionController],
      providers: [ApplicantOptionService],
    }).compile();

    controller = module.get<ApplicantOptionController>(ApplicantOptionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
