import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { CaptchaProvider } from '@/modules/auth/enum/captcha-provider.enum';
import { ConfigService } from '@nestjs/config';
import * as svgCaptcha from 'svg-captcha';
import { randomUUID } from 'crypto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import axios from 'axios';

@Injectable()
export class CaptchaService {
  private readonly logger = new Logger(CaptchaService.name);
  constructor(@Inject(CACHE_MANAGER) private readonly cacheManager: Cache) {}

  async generateCaptcha() {
    const captchaValue = svgCaptcha.create({
      size: 6,
      noise: 4,
      color: true,
      ignoreChars: '0oO1iIl',
    });

    const captchaId = randomUUID();

    await this.cacheManager.set(
      `captcha:${captchaId}`,
      captchaValue.text,
      5 * 60 * 1000,
    );

    return { captchaId, svg: { data: captchaValue.data } };
  }

  async verify(captchaId: string, captchaValue: string): Promise<boolean> {
    if (typeof captchaId !== 'string' || typeof captchaValue !== 'string')
      return false;
    const storedValue = await this.cacheManager.get<string>(
      `captcha:${captchaId}`,
    );

    if (!storedValue) {
      return false;
    }

    const isValid = storedValue.toLowerCase() === captchaValue.toLowerCase();
    if (isValid) {
      await this.cacheManager.del(`captcha:${captchaId}`);
    }

    return isValid;
  }
}
