import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as QRCode from 'qrcode';

@Injectable()
export class DocumentCryptoService {
  private readonly hmacSecret: string;
  private readonly baseUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.hmacSecret =
      this.configService.get<string>('DOCUMENT_SIGNING_SECRET') ||
      this.configService.get<string>('JWT_SECRET') ||
      'dev-document-signing-secret';
    const baseUrl = this.configService.get<string>('BASE_URL', 'http://localhost:3000').replace(/\/+$/, '');
    const prefix = this.configService.get<string>('API_PREFIX', 'api/v1');
    this.baseUrl = baseUrl.endsWith('/' + prefix) ? baseUrl : baseUrl + '/' + prefix;
  }

  /** Canonical SHA-256 hash of a frozen snapshot object */
  computeSnapshotHash(snapshot: Record<string, unknown>): string {
    const canonical = JSON.stringify(snapshot, Object.keys(snapshot).sort());
    return crypto.createHash('sha256').update(canonical).digest('hex');
  }

  /** Generates a URL-safe HMAC signature for QR verification */
  signSerial(serialNumber: string, documentHash: string): string {
    return crypto
      .createHmac('sha256', this.hmacSecret)
      .update(`${serialNumber}:${documentHash}`)
      .digest('hex')
      .slice(0, 24);
  }

  verifySignature(
    serialNumber: string,
    documentHash: string,
    signature: string,
  ): boolean {
    const expected = this.signSerial(serialNumber, documentHash);
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'utf8'),
      Buffer.from(signature, 'utf8'),
    );
  }

  buildVerificationUrl(serialNumber: string, documentHash: string): string {
    const sig = this.signSerial(serialNumber, documentHash);
    const encodedSerial = encodeURIComponent(serialNumber);
    return `${this.baseUrl}/official-documents/verify?serial=${encodedSerial}&sig=${sig}`;
  }

  async generateQrPngBuffer(url: string): Promise<Buffer> {
    return QRCode.toBuffer(url, {
      type: 'png',
      width: 140,
      margin: 1,
      errorCorrectionLevel: 'M',
    });
  }
}
