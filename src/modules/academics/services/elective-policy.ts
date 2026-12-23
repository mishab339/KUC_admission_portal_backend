export function isElectiveSection(code?: string | null) {
  return code === 'ELECTIVE' || Boolean(code?.startsWith('ELECTIVE_'));
}
