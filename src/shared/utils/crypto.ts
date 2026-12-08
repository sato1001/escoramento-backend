import crypto from 'node:crypto';

export function generateLookupToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function hashLookupToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function verifyLookupToken(providedToken: string, storedHash: string): boolean {
  const providedHash = hashLookupToken(providedToken);
  const a = Buffer.from(providedHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

export function generateProtocolCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `ESC-${year}-${suffix}`;
}
