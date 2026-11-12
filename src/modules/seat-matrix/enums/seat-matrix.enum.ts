export enum SeatQuotaCategory {
  // ── Merit / CAP-distributed ────────────────────────────────────────────────
  OPEN_MERIT = 'OPEN_MERIT',
  SC = 'SC',
  ST = 'ST',
  EWS = 'EWS',
  SEBC_ETB = 'SEBC_ETB',
  SEBC_MU = 'SEBC_MU',
  SEBC_LC = 'SEBC_LC',
  SEBC_OBX = 'SEBC_OBX',
  SEBC_OBH = 'SEBC_OBH',

  // ── Institutional (not CAP-allotted) ──────────────────────────────────────
  COMMUNITY_QUOTA = 'COMMUNITY_QUOTA',
  MANAGEMENT_QUOTA = 'MANAGEMENT_QUOTA',

  // ── Supernumerary / over-and-above (percentage-based) ─────────────────────
  PWBD = 'PWBD',
  EWS_EXTRA = 'EWS_EXTRA',
  KLM = 'KLM',
  ULM = 'ULM',
  STRIFE_HIT_STUDENTS = 'STRIFE_HIT_STUDENTS',
  KASHMIRI_QUOTA = 'KASHMIRI_QUOTA',

  // ── Supernumerary / over-and-above (fixed count) ─────────────────────────
  TRANSGENDER = 'TRANSGENDER',
  SPORTS = 'SPORTS',
  CHILDRENS_HOME_INMATES = 'CHILDRENS_HOME_INMATES',
  LAKSHADWEEP = 'LAKSHADWEEP',
  JAMMU_KASHMIR = 'JAMMU_KASHMIR',
  ANDAMAN_NICOBAR = 'ANDAMAN_NICOBAR',
  ARMED_FORCES = 'ARMED_FORCES',
}

export enum SeatMatrixStatus {
  DRAFT = 'DRAFT',
  APPROVED = 'APPROVED',
  PUBLISHED = 'PUBLISHED',
  LOCKED = 'LOCKED',
}
