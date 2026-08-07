import { Test, TestingModule } from '@nestjs/testing';
import { ApplicantOptionController } from '../applicant-option.controller';
import { ApplicantOptionService } from '../services/applicant-option.service';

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
