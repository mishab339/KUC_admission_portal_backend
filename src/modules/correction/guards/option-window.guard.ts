import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Observable } from 'rxjs';

import { SystemSettingsService } from '../../system-settings/system-settings.service';
import { ApplicationService } from '../../applications/services/application.service';

@Injectable()
export class OptionCorrectionWindowGuard implements CanActivate {
  constructor(
    private readonly settingsService: SystemSettingsService,
    private readonly applicationService: ApplicationService,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    // // 1. Check if global/phase correction window is ACTIVE
    // const isWindowActive = await this.checkActiveCorrectionWindow();
    // if (!isWindowActive) {
    //   throw new ForbiddenException(
    //     'Option editing is currently closed. Correction window is not active.',
    //   );
    // }

    // 1. Check master toggle switch (Read from RAM instantly)
    const isMasterToggleOn = this.settingsService.getBoolean(
      'OPTION_CORRECTION_WINDOW_ACTIVE',
      false,
    );

    if (!isMasterToggleOn) {
      throw new ForbiddenException(
        'Option editing is currently disabled by the administration.',
      );
    }

    // 2. Check date boundaries
    const now = new Date();
    const startDate = this.settingsService.getDate(
      'OPTION_CORRECTION_START_DATE',
    );
    const endDate = this.settingsService.getDate('OPTION_CORRECTION_END_DATE');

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

    // 2. Ensure application is submitted and fee is paid
    const application = await this.applicationService.getApplicationByUserId(
      user.id,
    );

    if (!application) {
      throw new BadRequestException(
        'No application record found for this user.',
      );
    }

    if (!application.isApplicationFeePaid) {
      throw new ForbiddenException(
        'You can only request option changes after completing application fee payment.',
      );
    }

    if (!application.isCorrectionFeePaid) {
      throw new ForbiddenException(
        'You can only request option changes after completing correction fee payment.',
      );
    }

    request.application = application;
    return true;
  }

  private async checkActiveCorrectionWindow(): Promise<boolean> {
    // Query your SystemSettings / AdmissionPhase table for active window dates
    return true;
  }

  private async fetchStudentApplication(appId: string): Promise<any> {
    // Fetch application state
    return { isFeePaid: true };
  }
}
