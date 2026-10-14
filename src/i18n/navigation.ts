import {createNavigation} from 'next-intl/navigation';
import {routing} from './routing';

// Locale-aware wrappers around Next.js' navigation APIs. Import `Link` from
// here rather than `next/link` so hrefs keep the active locale prefix.
export const {Link, redirect, usePathname, useRouter, getPathname} =
  createNavigation(routing);
