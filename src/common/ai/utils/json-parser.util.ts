import { BadRequestException } from '@nestjs/common';

export class JsonParser {
  static parse<T>(text: string): T {
    try {
      const cleaned = text
        .replace(/```json/g, '')
        .replace(/```/g, '')
        .trim();

      return JSON.parse(cleaned) as T;
    } catch {
      throw new BadRequestException('AI returned invalid JSON');
    }
  }
}