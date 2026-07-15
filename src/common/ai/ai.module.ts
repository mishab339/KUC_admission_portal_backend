import { Global, Module } from '@nestjs/common';
import { AIService } from './ai.service';
import { GeminiProvider } from './providers/gemini.provider';

@Global()
@Module({
  providers: [
    AIService,
    GeminiProvider,
  ],
  exports: [
    AIService,
  ],
})
export class AIModule {}