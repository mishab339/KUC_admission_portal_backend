import { Module } from '@nestjs/common';
import { IndexMarkController } from './indexMark.controller';
import { IndexMarkService } from './indexMark.service';

@Module({
  controllers: [IndexMarkController],
  providers: [IndexMarkService],
  exports: [IndexMarkService],
})
export default class IndexMarkModule {}
