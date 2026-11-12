import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { AIProvider } from '@/common/ai/interfaces/ai-provider.interface';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GeminiProvider implements AIProvider {
  private readonly logger = new Logger(GeminiProvider.name);

  constructor(private readonly configService:ConfigService){}
  private readonly url =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

  async generate(prompt: string): Promise<string> {

    const apiKey = this.configService.get<string>('aiConfig.geminiApi')
    const response = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY!,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      }),
    });

    if (!response.ok) {
      const error = await response.text();

      this.logger.error(error);

      throw new InternalServerErrorException('Gemini request failed');
    }

    const data = await response.json();

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new InternalServerErrorException(
        'Gemini returned an empty response',
      );
    }

    return text;
  }
}