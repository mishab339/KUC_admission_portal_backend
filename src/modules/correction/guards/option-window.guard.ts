import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { SystemSettingsService } from '@/modules/system-settings/system-settings.service';
import { ApplicationService } from '@/modules/applications/services/application.service';
import { Reflector } from '@nestjs/core';
import { SKIP_GUARD } from '@/common/decorators/skip-guard.decorator';

@Injectable()
export class OptionCorrectionWindowGuard implements CanActivate {
  constructor(
    private readonly settingsService: SystemSettingsService,
    private readonly applicationService: ApplicationService,
    private reflector: Reflector,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const skipGuard = this.reflector.getAllAndOverride<boolean>(SKIP_GUARD, [
      context.getClass(),
      context.getHandler(),
    ]);

    if (skipGuard) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const isMasterToggleOn = this.settingsService.getBoolean(
      'OPTION_CORRECTION_WINDOW_ACTIVE',
      false,
    );

    console.log(isMasterToggleOn);

    if (!isMasterToggleOn) {
      throw new ForbiddenException(
        'Option editing is currently disabled by the administration.',
      );
    }

    const now = new Date();
    const startDate = this.settingsService.getDate(
      'OPTION_CORRECTION_START_DATE',
    );
    const endDate = this.settingsService.getDate('OPTION_CORRECTION_END_DATE');

    console.log(startDate, endDate);

    if (startDate && now < startDate) {
      throw new ForbiddenException(
        `Option editing window opens on ${startDate.toISOString()}`,
      );
    }

    if (endDate && now > endDate) {
      throw new ForbiddenException(
        'Option editing window has officially closed.',
      );
    }

    const application = await this.applicationService.getApplicationByUserId(
      user.id,
    );

    console.log(application);

    if (!application) {
      throw new BadRequestException(
        'No application record found for this user.',
      );
    }

    if (!application.isLocked) {
      throw new ForbiddenException('Initial registration has not ended');
    }
      
    request.application = application;
    return true;
  }

  private async checkActiveCorrectionWindow(): Promise<boolean> {
    return true;
  }

  private async fetchStudentApplication(appId: string): Promise<any> {
    return { isFeePaid: true };
  }
}
