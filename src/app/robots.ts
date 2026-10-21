import type {MetadataRoute} from "next";
import {PRIVATE_PATHS, SITE_ORIGIN} from "@/lib/site";
import {routing} from "@/i18n/routing";

export default function robots(): MetadataRoute.Robots {
  // Everything behind a login, in every locale, plus the API and the auth
  // callback. A crawler following a magic link would burn it.
  const disallow = [
    "/api/",
    "/auth/",
    ...routing.locales.flatMap((locale) =>
      PRIVATE_PATHS.map((path) => `/${locale}${path}`),
    ),
  ];

  return {
    rules: [{userAgent: "*", allow: "/", disallow}],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
    host: SITE_ORIGIN,
  };
}
