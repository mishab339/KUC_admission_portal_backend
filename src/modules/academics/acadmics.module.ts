import { Module } from '@nestjs/common';
import { AcademicController } from './academics.controller';
import { academicService } from './acadmic.service';

Module({
  controllers: [AcademicController],
  providers: [academicService],
  exports: [academicService],
});
export class AcademicModule {}
