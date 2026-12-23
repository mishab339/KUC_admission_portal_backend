import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GeneralRankListRun } from '../entities/general-rank-list-run.entity';
import { GeneralRankList } from '../entities/general-rank-list.entity';
import { RankListRunStatus } from '../enums/rank-list-status.enum';

@Injectable()
export class GeneralRankListService {
  constructor(
    @InjectRepository(GeneralRankListRun)
    private readonly rankListRunRepository: Repository<GeneralRankListRun>,
    @InjectRepository(GeneralRankList)
    private readonly generalRankListRepository: Repository<GeneralRankList>,
  ) {}

  async getLatestCompletedRun(
    collegeCourseId: string,
  ): Promise<GeneralRankListRun> {
    const run = await this.rankListRunRepository.findOne({
      where: {
        collegeCourseId,
        status: RankListRunStatus.COMPLETED,
      },
      order: {
        completedAt: 'DESC',
      },
    });

    if (!run) {
      throw new NotFoundException(
        `No completed rank list run for college course ${collegeCourseId}`,
      );
    }

    return run;
  }

  async getGeneralRankListForRun(rankListRunId: string) {
    return await this.generalRankListRepository.find({
      where: { rankListRunId },
      order: { rankGeneral: 'ASC' },
    });
  }
}
