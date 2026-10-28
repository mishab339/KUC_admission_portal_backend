export enum SeatQuotaCategory  {
  // Merit Quota Categories
  OPEN_MERIT = 'OPEN_MERIT',
  SEBC_ETB = 'SEBC_ETB', // Ezhava / Thiyya / Billava
  SEBC_MU = 'SEBC_MU', // Muslim
  SEBC_LC = 'SEBC_LC', // Latin Catholic
  SEBC_OBX = 'SEBC_OBX', // Other Backward Christian
  SEBC_OBH = 'SEBC_OBH', // Other Backward Hindu
  SCHEDULED_CASTE = 'SC',
  SCHEDULED_TRIBE = 'ST',
  EWS = 'EWS',// Economically Weaker Section

  // Institutional Quotas
  COMMUNITY_QUOTA = 'COMMUNITY_QUOTA',
  MANAGEMENT_QUOTA = 'MANAGEMENT_QUOTA',

  // Supernumerary / Over-and-above Seats
  PWBD = 'PWBD',                   // Persons with Benchmark Disability (5%)
  SPORTS = 'SPORTS',               // Sports Quota (2 seats)
  TRANSGENDER = 'TRANSGENDER',     // Transgender (2 seats)
  CHILDRENS_HOME = 'CHILDRENS_HOME', // Govt. Children's Home (1 seat)
  LAKSHADWEEP = 'LAKSHADWEEP',     // Union Territory (1 seat)
  JAMMU_KASHMIR = 'JAMMU_KASHMIR', // J&K Nominees (2 seats)

  KLM = 'KANNADA_LINGUISTIC_MINORITY',
  UML = 'URDU_LINGUISTIC_MINORITY'
}

export enum SeatMatrixStatus {
  DRAFT = 'DRAFT',
  APPROVED = 'APPROVED',
  PUBLISHED = 'PUBLISHED',
  LOCKED = 'LOCKED',
}
