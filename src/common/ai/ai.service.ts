import { Injectable } from '@nestjs/common';
import { AIProvider } from './interfaces/ai-provider.interface';
import { GeminiProvider } from './providers/gemini.provider';
import { JsonParser } from './utils/json-parser.util';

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