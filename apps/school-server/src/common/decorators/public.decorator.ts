import { SetMetadata } from '@nestjs/common';

/** Metadata key read by route guards that protect everything by default. */
export const IS_PUBLIC_KEY = 'school:is_public';

/**
 * Marks a route as reachable without a console session. Only sign-in and the
 * offline PIN recovery route use this; everything else under the console
 * prefix needs the token returned by `POST /console/login`.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
