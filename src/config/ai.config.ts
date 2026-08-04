import { registerAs } from '@nestjs/config';

export default registerAs('aiConfig', () => ({
  geminiApi: process.env.GEMINI_API,
}));
