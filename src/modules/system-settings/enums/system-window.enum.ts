/**
 * ADJUST: add/rename to match every window concept your system actually
 * needs. The point of generalizing is that adding a new window type is
 * ONE enum member, not a new entity/service/migration — extend this
 * freely as the portal grows (e.g. a future PAYMENT_WINDOW,
 * DOCUMENT_RESUBMISSION_WINDOW, etc.) without touching SystemWindowService.
 */
export enum WindowType {
  APPLICATION_REGISTRATION = 'application_registration',
  SUPPLEMENTARY_REGISTRATION = 'supplementary_registration',
  ADMISSION = 'admission',
  OPTION_EDIT = 'option_edit',
  ALLOTMENT = 'allotment',
}
