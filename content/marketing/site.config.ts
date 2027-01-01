/** Public marketing decisions. Empty fields deliberately mean “not supplied”. */
export type SiteMode = 'live' | 'prelaunch';
export const SITE_MODE: SiteMode = 'prelaunch';
export const PRODUCT_NAME = 'School CBT Platform';
export const PUBLIC_CONTACT = {
  email: undefined as string | undefined,
  phone: undefined as string | undefined,
  whatsapp: undefined as string | undefined,
};
export const LEGAL_PAGES = {
  privacy: false,
  terms: false,
} as const;
export const PRELAUNCH_NOTICE = 'These pages describe how the platform is designed to work.';
