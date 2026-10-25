import {defineRouting} from 'next-intl/routing';

export const routing = defineRouting({
  // Every locale the UI is translated into. Add one here, add a matching
  // file in `messages/`, and the rest of the app picks it up automatically.
  // Order matters: this is the order shown in the locale switcher.
  locales: ['en', 'de', 'es', 'fr'],

  // Used when no locale matches the request
  defaultLocale: 'en'
});

export type AppLocale = (typeof routing.locales)[number];
