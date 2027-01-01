import type { Metadata } from 'next';
import { PRODUCT_NAME } from './site-config';
export function publicOrigin(): string | undefined {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configured) return undefined;
  try {
    const url = new URL(configured);
    return ['https:', 'http:'].includes(url.protocol) ? url.origin : undefined;
  } catch {
    return undefined;
  }
}
export function publicMetadata(title: string, description: string, path: string): Metadata {
  const origin = publicOrigin();
  return {
    title: `${title} | ${PRODUCT_NAME}`,
    description,
    ...(origin
      ? { metadataBase: new URL(origin), alternates: { canonical: `${origin}${path}` } }
      : {}),
    openGraph: {
      title,
      description,
      siteName: PRODUCT_NAME,
      type: 'website',
      ...(origin ? { url: `${origin}${path}` } : {}),
    },
    twitter: { card: 'summary', title, description },
  };
}
