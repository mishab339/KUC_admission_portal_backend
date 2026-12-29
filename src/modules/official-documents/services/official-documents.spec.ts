import { ConfigService } from '@nestjs/config';
import { DocumentCryptoService } from './document-crypto.service';
import { DocumentSequenceService } from './document-sequence.service';

describe('OfficialDocuments Core Services', () => {
  const configService = {
    get: (_key: string, defaultVal?: string) => defaultVal ?? 'test-secret',
  } as unknown as ConfigService;

  const cryptoService = new DocumentCryptoService(configService);
  const sequenceService = new DocumentSequenceService();

  it('produces deterministic SHA-256 hashes and valid HMAC signatures', () => {
    const hash1 = cryptoService.computeSnapshotHash({ b: 2, a: 1 });
    const hash2 = cryptoService.computeSnapshotHash({ a: 1, b: 2 });
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);

    const sig = cryptoService.signSerial('TC/2026/CLG01/000001', hash1);
    expect(
      cryptoService.verifySignature('TC/2026/CLG01/000001', hash1, sig),
    ).toBe(true);
    expect(
      cryptoService.verifySignature('TC/2026/CLG01/000002', hash1, sig),
    ).toBe(false);
  });

  it('formats serial numbers cleanly with and without college code', () => {
    expect(sequenceService.formatSerial('AM', 2026, 42)).toBe('AM/2026/000042');
    expect(sequenceService.formatSerial('TC', 2026, 7, 'C101')).toBe(
      'TC/2026/C101/000007',
    );
  });
});
