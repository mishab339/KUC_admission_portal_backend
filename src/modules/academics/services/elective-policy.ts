export function isElectiveSection(code?: string | null) {
  return code === 'PART_3' || code === 'ELECTIVE' || Boolean(code?.startsWith('ELECTIVE_'));
}
