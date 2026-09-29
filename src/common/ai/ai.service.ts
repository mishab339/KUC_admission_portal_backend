import { Injectable } from '@nestjs/common';
import { AIProvider } from '@/common/ai/interfaces/ai-provider.interface';
import { GeminiProvider } from '@/common/ai/providers/gemini.provider';
import { JsonParser } from '@/common/ai/utils/json-parser.util';

@Injectable()
export class AIService {
  constructor(
    private readonly provider: GeminiProvider, // Can be swapped later
  ) {}

  /**
   * Generate plain text
   */
  async generateText(prompt: string): Promise<string> {
    return this.provider.generate(prompt);
  }

  /**
   * Generate structured JSON
   */
  async generateJson<T>(prompt: string): Promise<T> {
    const response = await this.provider.generate(prompt);

    return JsonParser.parse<T>(response);
  }
}