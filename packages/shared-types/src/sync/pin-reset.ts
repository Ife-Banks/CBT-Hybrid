import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Console PIN reset codes (API and Sync Specification section 12.2).
 *
 * A School Admin or the Platform Owner asks the cloud for a code and reads it to
 * the invigilator; the school server verifies it offline. The secret is the
 * device secret issued at activation, so the cloud and the school derive the
 * same code from one shared implementation.
 */

/** Codes are derived per hour; the school accepts the current and previous hour. */
export const PIN_RESET_HOUR_MS = 3_600_000;

/** Digits in a 256-bit number, used to left-pad the digest before taking the head. */
const DIGEST_DECIMAL_LENGTH = String(2n ** 256n - 1n).length;

/** Number of digits in a code. */
export const PIN_RESET_CODE_LENGTH = 8;

/**
 * The code for the hour containing `at`: the first eight digits of
 * `HMAC-SHA256(device_secret, "pin-reset|" + floor(unix_time / 3600))` read as a
 * decimal number.
 */
export function pinResetCode(deviceSecret: string, at: Date): string {
  const hour = Math.floor(at.getTime() / PIN_RESET_HOUR_MS);
  const digest = createHmac('sha256', deviceSecret)
    .update(`pin-reset|${hour}`, 'utf8')
    .digest('hex');
  const decimal = BigInt(`0x${digest}`).toString(10).padStart(DIGEST_DECIMAL_LENGTH, '0');
  return decimal.slice(0, PIN_RESET_CODE_LENGTH);
}

/**
 * True when `presented` matches the code for the hour containing `at` or the
 * hour before it, so a code issued just before a boundary still works (12.2).
 */
export function verifyPinResetCode(deviceSecret: string, presented: string, at: Date): boolean {
  const candidate = typeof presented === 'string' ? presented.trim() : '';
  if (!new RegExp(`^\\d{${PIN_RESET_CODE_LENGTH}}$`).test(candidate)) return false;
  if (constantTimeEquals(candidate, pinResetCode(deviceSecret, at))) return true;
  return constantTimeEquals(
    candidate,
    pinResetCode(deviceSecret, new Date(at.getTime() - PIN_RESET_HOUR_MS)),
  );
}

/** When the code minted at `at` stops verifying, i.e. the end of the next hour. */
export function pinResetValidUntil(at: Date): Date {
  const hour = Math.floor(at.getTime() / PIN_RESET_HOUR_MS);
  return new Date((hour + 2) * PIN_RESET_HOUR_MS);
}

function constantTimeEquals(left: string, right: string): boolean {
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
