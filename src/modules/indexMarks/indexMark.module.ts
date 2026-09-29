import { Module } from '@nestjs/common';
import { IndexMarkController } from '@/modules/indexMarks/indexMark.controller';
import { IndexMarkService } from '@/modules/indexMarks/indexMark.service';

@Module({
  controllers: [IndexMarkController],
  providers: [IndexMarkService],
  exports: [IndexMarkService],
})
export default class IndexMarkModule {}
