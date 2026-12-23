import {
  MAX_OPTIONS_PER_APPLICATION,
  getMaximumOptionsPerApplication,
} from '@/modules/applicant-option/constant/option.contant';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Application } from '../entities/application.entity';
import { ApplicationStatus } from '../enum/application-status.enum';
import { ApplicationType } from '../enum/application-type.enum';
import { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';

export function windowOpen(window: SystemWindow | null, now = Date.now()) {
  return (
    !!window?.isActive &&
    window.startsAt.getTime() <= now &&
    now <= window.endsAt.getTime()
  );
}

export async function findOpenRegistrationWindow(manager: EntityManager) {
  for (const key of [
    WindowType.APPLICATION_REGISTRATION,
    WindowType.SUPPLEMENTARY_REGISTRATION,
  ]) {
    const window = await manager.findOne(SystemWindow, {
      where: { key },
      lock: { mode: 'pessimistic_read' },
    });
    if (windowOpen(window)) return window;
  }
  return null;
}

export async function requireWindow(
  manager: EntityManager,
  key = WindowType.APPLICATION_REGISTRATION,
) {
  const window =
    key === WindowType.APPLICATION_REGISTRATION
      ? await findOpenRegistrationWindow(manager)
      : await manager.findOne(SystemWindow, {
          where: { key },
          lock: { mode: 'pessimistic_read' },
        });
  if (!window || !windowOpen(window))
    throw new ForbiddenException('The requested application window is closed');
  return window;
}

export function isEditableDraft(app: Application) {
  return (
    app.status === ApplicationStatus.DRAFT &&
    !app.isLocked &&
    !app.isFrozen &&
    !app.submittedAt
  );
}

export async function lockApplication(
  manager: EntityManager,
  where: { id: string } | { userId: string },
) {
  if (!('id' in where ? where.id : where.userId))
    throw new ForbiddenException();
  const app = await manager.findOne(Application, {
    where,
    lock: { mode: 'pessimistic_write' },
  });
  if (!app || String(app.applicationType) !== String(ApplicationType.UG)) {
    throw new NotFoundException('UG application not found');
  }
  return app;
}

export async function lockDraftWithWindow(manager: EntityManager, id: string) {
  const app = await lockApplication(manager, { id });
  if (!isEditableDraft(app))
    throw new ForbiddenException('Application is not an editable draft');
  const window = await requireWindow(manager);
  return { app, window };
}

export async function lockDraft(manager: EntityManager, id: string) {
  return (await lockDraftWithWindow(manager, id)).app;
}

type Choice = { collegeCourseId: string; priorityNumber: number };
export function hasValidOptionPriorities(
  options: Choice[],
  maximumOptions = MAX_OPTIONS_PER_APPLICATION,
) {
  const collegeCourseIds = new Set(
    options.map((applicantOption) => applicantOption.collegeCourseId),
  );
  const priorityNumbers = new Set(
    options.map((applicantOption) => applicantOption.priorityNumber),
  );
  return (
    options.length >= 1 &&
    options.length <= maximumOptions &&
    collegeCourseIds.size === options.length &&
    options.every((_, optionIndex) => priorityNumbers.has(optionIndex + 1))
  );
}

export async function validateApplicantOptions(
  manager: EntityManager,
  options: Choice[],
) {
  const maximumOptions = await getMaximumOptionsPerApplication(manager);
  if (!hasValidOptionPriorities(options, maximumOptions))
    throw new BadRequestException(
      `Select 1 to ${maximumOptions} distinct offerings ranked consecutively from 1`,
    );
  const availableCollegeCourses = await manager.find(CollegeCourse, {
    where: {
      id: In(options.map((applicantOption) => applicantOption.collegeCourseId)),
      isActive: true,
      course: { isActive: true, isAdmissionOpen: true, isInCap: true },
      college: { isActive: true },
    },
  });
  if (availableCollegeCourses.length !== options.length)
    throw new BadRequestException('One or more CAP offerings are unavailable');
}
