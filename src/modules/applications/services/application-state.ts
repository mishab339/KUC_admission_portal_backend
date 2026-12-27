import { admissionsAreClosed, requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { isUUID } from 'class-validator';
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
  if (await admissionsAreClosed(manager)) return null;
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
  if (key !== WindowType.APPLICATION_REGISTRATION)
    await requireOpenAdmissions(manager);
  const window =
    key === WindowType.APPLICATION_REGISTRATION
      ? await findOpenRegistrationWindow(manager)
      : await manager.findOne(SystemWindow, {
          where: { key },
          lock: { mode: 'pessimistic_read' },
        });
  if (!window || !windowOpen(window))
    throw new ForbiddenException(
      key === WindowType.ALLOTMENT
        ? 'Configure and enable an active allotment schedule before running allotment'
        : 'The requested application window is closed',
    );
  return window;
}

export async function findApplicationWindow(manager: EntityManager, status: ApplicationStatus) {
  if (status !== ApplicationStatus.MANAGEMENT_DRAFT && status !== ApplicationStatus.MANAGEMENT_SUBMITTED)
    return findOpenRegistrationWindow(manager);
  if (await admissionsAreClosed(manager)) return null;
  const registration = await manager.findOne(SystemWindow, {
    where: { key: WindowType.APPLICATION_REGISTRATION },
    order: { endsAt: 'DESC' }, lock: { mode: 'pessimistic_read' },
  });
  if (!registration || registration.endsAt.getTime() >= Date.now()) return null;
  const admission = await manager.findOne(SystemWindow, {
    where: { key: WindowType.ADMISSION, isActive: true },
    order: { startsAt: 'DESC' }, lock: { mode: 'pessimistic_read' },
  });
  return windowOpen(admission) ? admission : null;
}

export async function requireApplicationWindow(manager: EntityManager, status: ApplicationStatus) {
  const window = await findApplicationWindow(manager, status);
  if (!window) throw new ForbiddenException('The selected registration route is closed');
  return window;
}

export function isEditableDraft(app: Application) {
  return (
    (app.status === ApplicationStatus.DRAFT || app.status === ApplicationStatus.MANAGEMENT_DRAFT) &&
    !app.isLocked &&
    !app.isFrozen &&
    !app.submittedAt
  );
}

export async function selectedApplicationCriteria(
  manager: EntityManager,
  userId: string,
  applicationId?: string,
) {
  if (!userId) throw new ForbiddenException();
  const owner = { userId, applicationType: ApplicationType.UG };
  if (applicationId !== undefined) {
    if (!isUUID(applicationId)) throw new BadRequestException('Invalid applicationId');
    return { ...owner, id: applicationId };
  }

  const applications = await manager.find(Application, {
    where: owner,
    select: { id: true },
    take: 2,
  });
  if (!applications.length) throw new NotFoundException('UG application not found');
  if (applications.length > 1)
    throw new BadRequestException('Select an application using the applicationId query parameter');
  return { ...owner, id: applications[0].id };
}

export async function lockApplication(
  manager: EntityManager,
  where: { id: string; userId?: string },
) {
  if (!where.id)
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
  const window = await requireApplicationWindow(manager, app.status);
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
      college: { isActive: true, isInCap: true },
    },
  });
  if (availableCollegeCourses.length !== options.length)
    throw new BadRequestException('One or more CAP offerings are unavailable');
}
