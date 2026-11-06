import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { IndexMarkService } from './indexMark.service';
import { ApplicationService } from '../applications/services/application.service';

@Controller('index-mark')
export class IndexMarkController {
  constructor(
    private readonly indexMarkService: IndexMarkService,
    private readonly applicationService: ApplicationService,
  ) {}
  @Post()
  @HttpCode(HttpStatus.OK)
  async saveIndexMark(@CurrentUser('id') userId: string) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);

    const indexMarks = await this.indexMarkService.calculateAndSaveIndexMark(
      application.id,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Course preferences and index marks updated successfully.',
      data: {
        indexMarks,
      },
    };
  }
}
