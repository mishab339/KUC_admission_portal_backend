export enum GlobalRuleType {
  BONUS = 'BONUS',           // NCC/NSS/SPC/Scouts, Ex-servicemen — flat marks, may be mutually exclusive
  WEIGHTAGE = 'WEIGHTAGE',   // District/Taluk/Wayanad-ST weightage — flat marks, may stack
  DEDUCTION = 'DEDUCTION',   // Repeat-attempt penalty — computed formula, not a flat value
  RELAXATION = 'RELAXATION', // Category-based minimum-mark relaxation (SC/ST/SEBC/PWBD)
}

export enum RelaxationType {
  PASS_MINIMUM = 'PASS_MINIMUM',           // just needs to pass the subject
  PERCENT_RELAXATION = 'PERCENT_RELAXATION', // e.g. SEBC: 5% below prescribed minimum
}