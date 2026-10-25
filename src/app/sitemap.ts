import type {MetadataRoute} from "next";
import {routing} from "@/i18n/routing";
import {SITE_ORIGIN, languageAlternates} from "@/lib/site";

/** Only pages a signed-out reader can actually reach. */
const PUBLIC_PATHS = ["", "letters/new"];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return routing.locales.flatMap((locale) =>
    PUBLIC_PATHS.map((path) => ({
      url: `${SITE_ORIGIN}/${locale}${path ? `/${path}` : ""}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: path === "" ? 1 : 0.8,
      // Every entry declares its siblings, so the locales are understood as
      // one page in several languages rather than as competing pages.
      alternates: {languages: languageAlternates(path)},
    })),
  );
}
