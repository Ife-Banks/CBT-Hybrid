import { z } from 'zod';
import { createPublicKey } from 'node:crypto';

/** School codes are upper-case letters and digits, 3-6 characters. */
const schoolCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3,6}$/, 'Use 3-6 upper-case letters or digits');

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)), 'Invalid date');

const email = z.string().trim().toLowerCase().email('Enter a valid email address');

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .nullish()
    .transform((value) => value ?? null);

export const createSchoolSchema = z.object({
  name: z.string().trim().min(1).max(200),
  code: schoolCode,
  state: nullableText(100),
  contact_email: email.nullish().transform((value) => value ?? null),
  timezone: z.string().trim().min(1).max(64).default('Africa/Lagos'),
  /** Hosting agreement only. This does not provision a database or store credentials. */
  hosting_mode: z.enum(['vendor_hosted_isolated', 'school_managed']),
  plan: nullableText(64),
  student_cap: z
    .number()
    .int()
    .positive()
    .nullish()
    .transform((value) => value ?? null),
  licence_expires_on: isoDate.nullish().transform((value) => value ?? null),
});

export type CreateSchoolDto = z.infer<typeof createSchoolSchema>;

export const updateSchoolSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    code: schoolCode.optional(),
    state: nullableText(100).optional(),
    contact_email: email.nullish().optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    plan: nullableText(64).optional(),
    student_cap: z.number().int().positive().nullish().optional(),
    licence_expires_on: isoDate.nullish().optional(),
    status: z.enum(['active', 'suspended']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to change',
  });

export type UpdateSchoolDto = z.infer<typeof updateSchoolSchema>;

export const registerSchoolEndpointSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine((value) => {
      try {
        const url = new URL(value);
        return (
          url.protocol === 'https:' &&
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash &&
          url.hostname !== 'localhost'
        );
      } catch {
        return false;
      }
    }, 'Use a public HTTPS API address without credentials, query parameters, or fragments'),
});

export type RegisterSchoolEndpointDto = z.infer<typeof registerSchoolEndpointSchema>;

export const schoolCodeLookupSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,6}$/);

export const issueSchoolEndpointChallengeSchema = z.object({});

export const claimSchoolEndpointSchema = z.object({
  token: z.string().regex(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/i),
  endpoint: registerSchoolEndpointSchema.shape.endpoint,
  protocol_version: z.literal(1),
  /** Raw 32-byte Ed25519 public key, base64url encoded. */
  public_key: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/)
    .refine((value) => {
      try {
        const rawKey = Buffer.from(value, 'base64url');
        if (rawKey.length !== 32) return false;
        const derPrefix = Buffer.from('302a300506032b6570032100', 'hex');
        return createPublicKey({
          key: Buffer.concat([derPrefix, rawKey]),
          format: 'der',
          type: 'spki',
        }).asymmetricKeyType === 'ed25519';
      } catch {
        return false;
      }
    }, 'Use a valid raw Ed25519 public key encoded as base64url'),
  signature: z.string().regex(/^[A-Za-z0-9_-]{86}$/),
});

export type ClaimSchoolEndpointDto = z.infer<typeof claimSchoolEndpointSchema>;

export const inviteAdminSchema = z.object({
  full_name: z.string().trim().min(2).max(200),
  email,
});

export type InviteAdminDto = z.infer<typeof inviteAdminSchema>;

export const claimAdminInvitationSchema = z.object({
  token: z.string().trim().min(40).max(256),
  password: z.string().min(1).max(1024),
});
export type ClaimAdminInvitationDto = z.infer<typeof claimAdminInvitationSchema>;

export const publishReleaseSchema = z.object({
  version: z
    .string()
    .trim()
    .regex(/^\d+\.\d+\.\d+$/, 'Use semantic versioning, for example 1.2.0'),
  channel: z.enum(['stable', 'beta']).default('stable'),
  download_url: z.string().trim().url(),
  sha256: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{64}$/, 'Use the 64-character SHA-256 hex digest'),
  min_supported: z
    .string()
    .trim()
    .regex(/^\d+\.\d+\.\d+$/, 'Use semantic versioning, for example 1.2.0')
    .nullish()
    .transform((value) => value ?? null),
  notes: nullableText(2000),
});

export type PublishReleaseDto = z.infer<typeof publishReleaseSchema>;
