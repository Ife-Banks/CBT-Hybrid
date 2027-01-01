import { z } from 'zod';

/** Empty-string-tolerant optional port, for `.env` files with blank values. */
const optionalPort = z.preprocess(
  (value) => (value === '' || value === undefined ? undefined : value),
  z.coerce.number().int().min(1).max(65535).optional(),
);

/** Empty-string-tolerant optional secret; blank values count as unset. */
const optionalSecret = z.preprocess(
  (value) => (value === '' || value === undefined ? undefined : value),
  z.string().min(16).optional(),
);

/**
 * School-server configuration. Mostly environment-driven, with a local data
 * directory that holds the SQLite database and the exam-pack folders
 * (CBT-04 section 11.2).
 */
export const SchoolEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  /** Canonical port. */
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  /** Optional local override so both servers can run from one `.env`. */
  SCHOOL_SERVER_PORT: optionalPort,
  CBT_DATA_DIR: z.string().min(1).default('./data'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  BODY_LIMIT: z.string().default('10mb'),
  /**
   * HMAC secret for the short-lived login ticket (API spec 16.1). Optional so
   * development works out of the box; production should set it so login
   * tickets remain verifiable across a process restart.
   */
  TICKET_SIGNING_SECRET: optionalSecret,
  cloudSyncUrl: z.string().url().optional(),
  /**
   * Indicates the server should operate in offline mode.
   * Set `SERVER_OFFLINE=true` in the environment to disable all outbound sync calls.
   */
  OFFLINE_MODE: z
    .string()
    .transform((val) => val === 'true')
    .default(false),
  /** Apply a staged update automatically between sittings (CBT-04 section 6.4). */
  AUTO_UPDATE: z
    .string()
    .transform((val) => val === 'true')
    .default(false),
  /** Minutes between background update checks; 0 disables them. */
  UPDATE_CHECK_MINUTES: z.coerce.number().int().min(0).max(1440).default(5),
  /** Install root holding `node.exe`, `app/` and `tools/`; used to find the updater. */
  UPDATE_INSTALL_DIR: z.string().min(1).optional(),
  /** Minutes between background backup checks; 0 disables them (CBT-04 section 6.6). */
  BACKUP_CHECK_MINUTES: z.coerce.number().int().min(0).max(1440).default(15),
  /** How many local backups to keep (US-15.4 says the latest 30). */
  BACKUP_RETENTION: z.coerce.number().int().min(1).max(365).default(30),
  /** Local hour (0-23) of the nightly backup. */
  BACKUP_HOUR: z.coerce.number().int().min(0).max(23).default(22),
});

export type SchoolEnv = z.infer<typeof SchoolEnvSchema>;

/** The four exam-pack folders (Phase 1 task 2). */
export const EXAM_PACK_FOLDERS = ['pending', 'active', 'completed', 'archive'] as const;

/** Validate a school-server environment source. Throws on invalid values. */
export function loadSchoolEnv(source: NodeJS.ProcessEnv = process.env): SchoolEnv {
  const parsed = SchoolEnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid school-server configuration: ${issues}`);
  }
  return parsed.data;
}
