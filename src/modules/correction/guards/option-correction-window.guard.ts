import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { SystemSettingsService } from '@/modules/system-settings/services/system-settings.service';
import { ApplicationService } from '@/modules/applications/services/application.service';
import { Reflector } from '@nestjs/core';
import { SKIP_GUARD } from '@/common/decorators/skip-guard.decorator';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { SettingKey } from '@/modules/system-settings/enums/system-settings.enum';
import { SystemWindowService } from '@/modules/system-settings/services/system-window.service';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';

@Injectable()
export class OptionCorrectionWindowGuard implements CanActivate {
  constructor(
    private readonly settingsService: SystemSettingsService,
    private readonly applicationService: ApplicationService,
    private readonly systemWindowService:SystemWindowService,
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

   const isActive = this.systemWindowService.isWindowActive(WindowType.OPTION_EDIT)

    console.log(isActive);

    if (!isActive) {
      throw new ForbiddenException(
        'Option editing is currently disabled by the administration.',
      );
    }

    // const now = new Date();
    // const startDate = this.settingsService.getDate(
    //   SettingKey.OPTION_CORRECTION_START_DATE,
    // );
    // const endDate = this.settingsService.getDate(
    //   SettingKey.OPTION_CORRECTION_END_DATE,
    // );

    // console.log(startDate, endDate);

    // if (startDate && now < startDate) {
    //   throw new ForbiddenException(
    //     `Option editing window opens on ${startDate.toISOString()}`,
    //   );
    // }

    // if (endDate && now > endDate) {
    //   throw new ForbiddenException(
    //     'Option editing window has officially closed.',
    //   );
    // }

    const application = await this.applicationService.getApplicationByUserId(
      user.id,
    );

    // console.log(application);

    if (!application) {
      throw new BadRequestException(
        'No application record found for this user.',
      );
    }

    if (!application.isLocked) {
      throw new ForbiddenException('Initial registration has not ended');
    }

    if (application.status !== ApplicationStatus.SUBMITTED) {
      throw new ForbiddenException(
        'Application must be submitted before requesting option editing.',
      );
    }

    // const hasApproval = await this.optionEditRequestService.hasApprovedAccess(
    //   applicationId,
    //   activeWindow.id,
    // );
    // if (!hasApproval) {
    //   throw new ForbiddenException(
    //     'An edit window is open, but you do not have an approved option-edit request for it. Submit a request and wait for admin approval.',
    //   );
    // }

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
