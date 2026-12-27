import { Module } from '@nestjs/common';
import { MailServices } from './mail.service';

@Module({
  providers: [MailServices],
  exports: [MailServices],
})
export class MailModule {}
