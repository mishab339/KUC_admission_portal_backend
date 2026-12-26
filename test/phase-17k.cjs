const test = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { UserRole } = require('@/modules/users/enums/user-role.enum');
const { ApplicationOwnerGuard } = require('@/modules/auth/guards/application-owner.guard');
const { requireWindow, findOpenRegistrationWindow } = require('@/modules/applications/services/application-state');
const { WindowType } = require('@/modules/system-settings/enums/system-window.enum');
const { admissionClosureKey } = require('@/modules/admission/services/admission-closure');

test('closure overrides active registration and option windows', async () => {
  let closed = true;
  const manager = {
    findOne: async (_, { where }) => where.key === admissionClosureKey
      ? { value: String(closed) }
      : { isActive: true, startsAt: new Date(0), endsAt: new Date(Date.now() + 60000) },
  };
  assert.equal(await findOpenRegistrationWindow(manager), null);
  await assert.rejects(requireWindow(manager));
  await assert.rejects(requireWindow(manager, WindowType.OPTION_EDIT), /closed/);
  closed = false;
  await requireWindow(manager);
  await requireWindow(manager, WindowType.OPTION_EDIT);
});

test('application lookup checks both the selected ID and the signed-in owner', async () => {
  const applicationId = 'd37bb166-aee0-4a99-bc54-a3e73eeae48c';
  const guard = new ApplicationOwnerGuard({
    manager: { existsBy: async (_, where) => where.id === applicationId && where.userId === 'owner' },
  });
  const check = id => guard.canActivate({
    switchToHttp: () => ({ getRequest: () => ({
      user: { id, role: UserRole.APPLICANT }, params: { applicationId },
    }) }),
  });
  assert.equal(await check('owner'), true);
  assert.equal(await check('other'), false);
  assert.equal(await check(undefined), false);
});

test('allotment, seat publication and window controls require administrators', () => {
  for (const path of [
    'allotment/controllers/allotment',
    'allotment/controllers/allotment-round',
    'seat-matrix/controllers/seat-matrix',
    'system-settings/controllers/system-window',
  ]) {
    const controller = Object.values(require('@/modules/' + path + '.controller'))
      .find(value => value.name?.endsWith('Controller'));
    assert.deepEqual(Reflect.getMetadata('roles', controller), [UserRole.ADMIN]);
  }
});
