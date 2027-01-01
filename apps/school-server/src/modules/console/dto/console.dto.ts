import { z } from 'zod';
import { zodOrThrow } from './dto.utils';

const loginSchema = z.object({
  pin: z.string().length(6).regex(/^\d+$/),
  label: z.string().optional(),
});

const pinChangeSchema = z.object({
  old_pin: z.string().length(6).regex(/^\d+$/),
  new_pin: z.string().length(6).regex(/^\d+$/),
});

const pinResetSchema = z.object({
  reset_code: z.string().min(1),
  new_pin: z.string().length(6).regex(/^\d+$/),
});

const openSittingSchema = z.object({
  override_reason: z.string().trim().min(5).max(500).optional(),
});

const extraTimeSchema = z.object({
  minutes: z.number().int().min(1).max(180),
  reason: z.string().trim().min(5).max(500),
});
const actionReasonSchema = z.object({ reason: z.string().trim().min(5).max(500) });
const resetSessionSchema = z.object({ reason: z.string().trim().min(5).max(500), keep_answers: z.boolean() });

export type LoginDto = z.infer<typeof loginSchema>;
export type PinChangeDto = z.infer<typeof pinChangeSchema>;
export type PinResetDto = z.infer<typeof pinResetSchema>;
export type OpenSittingDto = z.infer<typeof openSittingSchema>;
export type ExtraTimeDto = z.infer<typeof extraTimeSchema>;
export type ActionReasonDto = z.infer<typeof actionReasonSchema>;
export type ResetSessionDto = z.infer<typeof resetSessionSchema>;

export const parseLogin = (value: unknown): LoginDto => zodOrThrow(loginSchema, value);
export const parsePinChange = (value: unknown): PinChangeDto => zodOrThrow(pinChangeSchema, value);
export const parsePinReset = (value: unknown): PinResetDto => zodOrThrow(pinResetSchema, value);
export const parseOpenSitting = (value: unknown): OpenSittingDto => zodOrThrow(openSittingSchema, value ?? {});
export const parseExtraTime = (value: unknown): ExtraTimeDto => zodOrThrow(extraTimeSchema, value);
export const parseActionReason = (value: unknown): ActionReasonDto => zodOrThrow(actionReasonSchema, value);
export const parseResetSession = (value: unknown): ResetSessionDto => zodOrThrow(resetSessionSchema, value);
