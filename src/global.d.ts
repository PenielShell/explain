import type {routing} from '@/i18n/routing';
import type messages from '../messages/en.json';

// Makes `useTranslations`/`getTranslations` keys and the `Locale` type
// checked at compile time against the English catalogue.
declare module 'next-intl' {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    Messages: typeof messages;
  }
}
