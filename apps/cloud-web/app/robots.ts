import type { MetadataRoute } from 'next';
import { publicOrigin } from '@/lib/public-metadata';
export default function robots(): MetadataRoute.Robots {
  const origin = publicOrigin();
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/sch-admin', '/teach', '/parent', '/platform', '/claim-invitation', '/api/'],
    },
    ...(origin ? { sitemap: `${origin}/sitemap.xml` } : {}),
  };
}
