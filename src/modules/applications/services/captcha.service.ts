import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { CaptchaProvider } from '../enum/captcha-provider.enum';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class CaptchaService {
  private readonly logger = new Logger(CaptchaService.name);
  private readonly provider: CaptchaProvider;
  private readonly secretKey: string;

  constructor(private readonly configService: ConfigService) {
    this.provider = this.configService.get<CaptchaProvider>(
      'CAPTCHA_PROVIDER',
      CaptchaProvider.HCAPTCHA,
    );
    this.secretKey = this.configService.get<string>('CAPTCHA_SECRET_KEY', '');
  }

  async verify(token: string, ipAddress?: string): Promise<void> {
    if (this.configService.get<string>('NODE_ENV') === 'test') {
      // Bypass captcha in test environment
      return;
    }
    if (!this.secretKey) {
      this.logger.warn(
        'CAPTCHA_SECRET_KEY not configured — skipping captcha verification',
      );
      return;
    }

    try {
      const isValid = await this.verifyToken(token, ipAddress);
      if (!isValid) {
        throw new BadRequestException(
          'Captcha verification failed. Please try again.',
        );
      }
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      if (error instanceof Error) {
        this.logger.error(`Captcha verification error: ${error.message}`);
      }
      throw new BadRequestException(
        'Captcha verification failed. Please try again.',
      );
    }
  }
  private async verifyToken(
    token: string,
    ipAddress?: string,
  ): Promise<boolean> {
    const verifyUrl = CaptchaProvider.HCAPTCHA
      ? 'https://hcaptcha.com/siteverify'
      : 'https://www.google.com/recaptcha/api/siteverify';
    const params = new URLSearchParams({
      secret: this.secretKey,
      response: token,
      ...(ipAddress ? { remoteip: ipAddress } : {}),
    });

    const { data } = await axios.post(verifyUrl, params.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 5000,
    });
    this.logger.debug(`Captcha response: ${JSON.stringify(data)}`);

    return data.success === true;
  }
}
