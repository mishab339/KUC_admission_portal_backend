import { ulid } from 'ulid';

export function generateCorrectionTicketNumber(prefix = 'CR'): string {
  // Format example: CR-202609-01HV8Z7K2M9N3P4Q5R6S7T8U9V
  // Or slice ULID for shorter IDs: CR-202609-01HV8Z7K2M
  return `${prefix}-${new Date().toISOString().slice(0, 7).replace('-', '')}-${ulid().slice(0, 10)}`;
}

export function generateOptionEditRequestTicketNumber(prefix: string): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();

  return `${prefix}-${timestamp}-${random}`;
}
