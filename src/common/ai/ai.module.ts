import { Global, Module } from '@nestjs/common';
import { AIService } from '@/common/ai/ai.service';
import { GeminiProvider } from '@/common/ai/providers/gemini.provider';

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