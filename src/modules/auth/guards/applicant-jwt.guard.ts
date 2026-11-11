import { BadRequestException, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { APPLICANT_LOCAL_STRATEGY } from '@/modules/auth/constants/auth.constants';
import { Observable } from 'rxjs';
import { CaptchaService } from '@/modules/auth/services/captcha.service';

@Injectable()
export class ApplicantAuthGuard extends AuthGuard(APPLICANT_LOCAL_STRATEGY) {
  constructor(private readonly captchaService: CaptchaService) {
    super()
  }
  async canActivate(context: ExecutionContext):Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const { captcha, captchaKey } = request.body;

    // 3. This now works smoothly with Type safety
    const isValidCaptcha = await this.captchaService.verify(captchaKey, captcha);
    
    if (!isValidCaptcha) {
      throw new BadRequestException('Invalid or expired Captcha');
    }
    
    const result = await super.canActivate(context);
    console.log(result);
    return result as boolean;
  }
}
