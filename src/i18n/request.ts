import * as rootParams from 'next/root-params';
import {notFound} from 'next/navigation';
import {hasLocale} from 'next-intl';
import {getRequestConfig} from 'next-intl/server';
import {routing} from './routing';

export default getRequestConfig(async ({locale}) => {
  // `locale` is only set when it was passed explicitly, e.g. from a Route
  // Handler or Server Action where root params aren't readable yet. Otherwise
  // read it from the `[locale]` root param, which keeps pages statically
  // renderable.
  if (!locale) {
    const paramValue = await rootParams.locale();

    if (hasLocale(routing.locales, paramValue)) {
      locale = paramValue;
    } else {
      notFound();
    }
  }

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default
  };
});
