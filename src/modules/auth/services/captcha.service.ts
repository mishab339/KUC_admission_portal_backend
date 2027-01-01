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
  //   private readonly provider: CaptchaProvider;
  //   private readonly secretKey: string;

  //   constructor(private readonly configService: ConfigService) {
  //     this.provider = this.configService.get<CaptchaProvider>(
  //       'CAPTCHA_PROVIDER',
  //       CaptchaProvider.HCAPTCHA,
  //     );
  //     this.secretKey = this.configService.get<string>('CAPTCHA_SECRET_KEY', '');
  //   }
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
    // if (this.configService.get<string>('NODE_ENV') === 'test') {
    //   // Bypass captcha in test environment
    //   return;
    // }
    // if (!this.secretKey) {
    //   this.logger.warn(
    //     'CAPTCHA_SECRET_KEY not configured — skipping captcha verification',
    //   );
    //   return;
    // }
    // try {
    //   const isValid = await this.verifyToken(token, ipAddress);
    //   if (!isValid) {
    //     throw new BadRequestException(
    //       'Captcha verification failed. Please try again.',
    //     );
    //   }
    // } catch (error) {
    //   if (error instanceof BadRequestException) throw error;
    //   if (error instanceof Error) {
    //     this.logger.error(`Captcha verification error: ${error.message}`);
    //   }
    //   throw new BadRequestException(
    //     'Captcha verification failed. Please try again.',
    //   );
    // }

    if (typeof captchaId !== "string" || typeof captchaValue !== "string") return false;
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

  //   private async verifyToken(
  //     token: string,
  //     ipAddress?: string,
  //   ): Promise<boolean> {
  //     const verifyUrl = CaptchaProvider.HCAPTCHA
  //       ? 'https://hcaptcha.com/siteverify'
  //       : 'https://www.google.com/recaptcha/api/siteverify';
  //     const params = new URLSearchParams({
  //       secret: this.secretKey,
  //       response: token,
  //       ...(ipAddress ? { remoteip: ipAddress } : {}),
  //     });

  //     const { data } = await axios.post(verifyUrl, params.toString(), {
  //       headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  //       timeout: 5000,
  //     });
  //     this.logger.debug(`Captcha response: ${JSON.stringify(data)}`);

  //     return data.success === true;
  //   }
}
