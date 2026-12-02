import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_PREFIX = 'scrypt';

export function hashPassword(plaintext: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plaintext, salt, 64).toString('hex');
  return `${SCRYPT_PREFIX}:${salt}:${derived}`;
}

export function verifyPassword(plaintext: string, stored: string): boolean {
  if (!stored || !plaintext) {
    return false;
  }

  if (!stored.startsWith(`${SCRYPT_PREFIX}:`)) {
    // Legacy plaintext fallback for pre-migration records
    const a = Buffer.from(plaintext, 'utf8');
    const b = Buffer.from(stored, 'utf8');
    return a.length === b.length && timingSafeEqual(a, b);
  }

  const parts = stored.split(':');
  if (parts.length !== 3) {
    return false;
  }

  const [, salt, storedHashHex] = parts;
  if (!salt || !storedHashHex) {
    return false;
  }

  try {
    const derived = scryptSync(plaintext, salt, 64);
    const storedBuf = Buffer.from(storedHashHex, 'hex');
    return derived.length === storedBuf.length && timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function generateTemporaryPassword(length = 16): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[randomInt(upper.length)],
    lower[randomInt(lower.length)],
    digits[randomInt(digits.length)],
    symbols[randomInt(symbols.length)],
  ];

  while (chars.length < length) {
    chars.push(all[randomInt(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function deriveUsername(phoneNumber: string, profileName?: string): string {
  const cleanDigits = phoneNumber.replace(/\D/g, '');
  const suffix = cleanDigits.slice(-6) || randomBytes(3).toString('hex');
  const rawSlug = (profileName ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  const rand = randomBytes(2).toString('hex');
  return rawSlug ? `${rawSlug}_${suffix.slice(-4)}_${rand}` : `pearson_${suffix}_${rand}`;
}
