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
    private readonly systemWindowService: SystemWindowService,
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

    const isActive = await this.systemWindowService.isWindowActive(
      WindowType.OPTION_EDIT,
    );

    if (!isActive) {
      throw new ForbiddenException(
        'Option editing is currently disabled by the administration.',
      );
    }

    const application = await this.applicationService.getApplicationByUserId(
      user.id,
      request.query.applicationId,
    );

    // console.log(application);

    if (!application) {
      throw new BadRequestException(
        'No application record found for this user.',
      );
    }

    if (
      application.isFrozen ||
      !application.submittedAt ||
      !application.isLocked
    ) {
      throw new ForbiddenException('Initial registration has not ended');
    }

    if (application.status !== ApplicationStatus.SUBMITTED) {
      throw new ForbiddenException(
        'Application must be submitted before requesting option editing.',
      );
    }

    request.application = application;
    return true;
  }
}
