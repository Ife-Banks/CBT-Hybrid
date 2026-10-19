import { describe, expect, it } from 'vitest';
import {
  PIN_RESET_HOUR_MS,
  pinResetCode,
  pinResetValidUntil,
  verifyPinResetCode,
} from './pin-reset';

const SECRET = 'device-secret';
const at = new Date('2026-10-19T08:30:00.000Z');

describe('console PIN reset codes (API spec 12.2)', () => {
  it('derives eight decimal digits', () => {
    expect(pinResetCode(SECRET, at)).toMatch(/^\d{8}$/);
  });

  it('is stable within an hour and changes across hours', () => {
    const sameHour = new Date(at.getTime() + 20 * 60 * 1000);
    expect(pinResetCode(SECRET, sameHour)).toBe(pinResetCode(SECRET, at));
    expect(pinResetCode(SECRET, new Date(at.getTime() + PIN_RESET_HOUR_MS))).not.toBe(
      pinResetCode(SECRET, at),
    );
  });

  it('depends on the device secret', () => {
    expect(pinResetCode('other-secret', at)).not.toBe(pinResetCode(SECRET, at));
  });

  it('accepts the code for the current and the previous hour', () => {
    const previous = new Date(at.getTime() - PIN_RESET_HOUR_MS);
    expect(verifyPinResetCode(SECRET, pinResetCode(SECRET, at), at)).toBe(true);
    expect(verifyPinResetCode(SECRET, pinResetCode(SECRET, previous), at)).toBe(true);
  });

  it('rejects the code for the next hour and malformed input', () => {
    const next = new Date(at.getTime() + PIN_RESET_HOUR_MS);
    expect(verifyPinResetCode(SECRET, pinResetCode(SECRET, next), at)).toBe(false);
    expect(verifyPinResetCode(SECRET, '1234567', at)).toBe(false);
    expect(verifyPinResetCode(SECRET, 'abcdefgh', at)).toBe(false);
    expect(verifyPinResetCode(SECRET, '', at)).toBe(false);
  });

  it('is valid until the end of the following hour', () => {
    // Minted in the 08:00 hour, so the school still verifies it through 09:59.
    expect(pinResetValidUntil(at).toISOString()).toBe('2026-10-19T10:00:00.000Z');
  });
});
