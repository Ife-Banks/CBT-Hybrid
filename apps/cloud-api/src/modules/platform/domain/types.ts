/**
 * Domain records for the Platform Owner API (API spec 12.1, US-1.1 to US-1.6).
 *
 * Schools are the only cloud-owned tenant records here. The licence fields the
 * spec names (`plan`, `state`, `contact_email`) have no dedicated columns, so
 * they live in `schools.settings` alongside the other school settings and are
 * merged rather than replaced on update.
 */

export type SchoolStatus = 'active' | 'suspended';
export type HostingMode = 'vendor_hosted_isolated' | 'school_managed' | 'legacy_shared';
export type HostingSetupStatus =
  | 'provisioning_required'
  | 'awaiting_school_endpoint'
  | 'endpoint_verification_required'
  | 'challenge_issued'
  | 'ready'
  | 'legacy_shared';

/** A `schools` row, camel-cased for the service layer. */
export interface SchoolRecord {
  id: string;
  code: string;
  name: string;
  status: string;
  timezone: string;
  gradeScaleId: string | null;
  maxStudents: number | null;
  licenceExpires: Date | null;
  settings: Record<string, unknown>;
  hostingMode?: HostingMode;
  hostingSetupStatus?: HostingSetupStatus;
  dataPlaneEndpoint?: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Body of `POST /platform/schools` (API spec 12.1). */
export interface CreateSchoolInput {
  name: string;
  code: string;
  state: string | null;
  contactEmail: string | null;
  timezone: string;
  hostingMode: Exclude<HostingMode, 'legacy_shared'>;
  plan: string | null;
  studentCap: number | null;
  /** `YYYY-MM-DD`; stored as midnight UTC. */
  licenceExpiresOn: string | null;
}

/** One `PATCH /platform/schools/:id`; only present fields are written. */
export interface UpdateSchoolInput {
  name?: string;
  code?: string;
  state?: string | null;
  contactEmail?: string | null;
  timezone?: string;
  plan?: string | null;
  studentCap?: number | null;
  licenceExpiresOn?: string | null;
  status?: SchoolStatus;
}

/** School-managed API address. Deliberately contains no database credentials. */
export interface RegisterSchoolEndpointInput {
  endpoint: string;
}

/** The `schools.settings` keys the platform owns. */
export interface PlatformSchoolSettings {
  plan?: string | null;
  state?: string | null;
  contact_email?: string | null;
  hosting_mode?: HostingMode;
  hosting_setup_status?: HostingSetupStatus;
  data_plane_endpoint?: string | null;
}

/**
 * Default grade scale every new school gets (CBT-02 section 2.4, BR-18):
 * A 70-100, B 60-69, C 50-59, D 45-49, E 40-44, F 0-39.
 */
export const DEFAULT_GRADE_BANDS = [
  { min: 70, max: 100, grade: 'A', remark: 'Excellent' },
  { min: 60, max: 69, grade: 'B', remark: 'Very good' },
  { min: 50, max: 59, grade: 'C', remark: 'Good' },
  { min: 45, max: 49, grade: 'D', remark: 'Pass' },
  { min: 40, max: 44, grade: 'E', remark: 'Fair' },
  { min: 0, max: 39, grade: 'F', remark: 'Fail' },
] as const;

/** A school as `GET /platform/schools` returns it. */
export interface SchoolView {
  id: string;
  code: string;
  name: string;
  status: string;
  timezone: string;
  hosting_mode: HostingMode;
  hosting_setup_status: HostingSetupStatus;
  data_plane_endpoint: string | null;
  state: string | null;
  contact_email: string | null;
  plan: string | null;
  student_cap: number | null;
  licence_expires_on: string | null;
  /** Active students, the number the licence cap applies to. */
  students: number;
  created_at: string;
  updated_at: string;
}
