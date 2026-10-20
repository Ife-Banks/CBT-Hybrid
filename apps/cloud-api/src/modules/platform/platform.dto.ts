import { z } from 'zod';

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

export const inviteAdminSchema = z.object({
  full_name: z.string().trim().min(2).max(200),
  email,
});

export type InviteAdminDto = z.infer<typeof inviteAdminSchema>;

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
