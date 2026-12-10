import {ImageResponse} from "next/og";
import {getTranslations} from "next-intl/server";
import {hasLocale} from "next-intl";
import {routing} from "@/i18n/routing";

export const size = {width: 1200, height: 630};
export const contentType ="image/png";
export const alt ="Explain";

/**
 * The social card, drawn as a letter on a desk so a shared link looks like the
 * product. Generated rather than a static file, so it is translated and cannot
 * drift from the copy.
 */
export default async function Image({
  params,
}: {
  params: Promise<{locale: string}>;
}) {
  const {locale} = await params;
  const resolved = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;

  const t = await getTranslations({locale: resolved, namespace: "HomePage"});
  const tMeta = await getTranslations({
    locale: resolved,
    namespace: "Metadata",
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f1efea",
          padding: 56,
        }}
      >
        <div
          style={{
            flex: 1,
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            background: "#fbfaf8",
            padding: "64px 72px",
            borderRadius: 22,
            boxShadow: "0 2px 4px rgba(40,34,26,0.07), 0 18px 40px rgba(40,34,26,0.16)",
          }}
        >
          <div
            style={{
              fontSize: 22,
              letterSpacing: 6,
              textTransform: "uppercase",
              color: "#6c665e",
            }}
          >
            {tMeta("title")}
          </div>
          <div
            style={{
              marginTop: 28,
              fontSize: 68,
              lineHeight: 1.1,
              color: "#1d1b18",
              maxWidth: 900,
            }}
          >
            {t("title")}
          </div>
          <div
            style={{
              marginTop: 28,
              fontSize: 30,
              lineHeight: 1.4,
              color: "#55504a",
              maxWidth: 820,
            }}
          >
            {t("subtitle")}
          </div>
          <div
            style={{
              marginTop: "auto",
              display: "flex",
              alignItems: "center",
              gap: 18,
              fontSize: 20,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: "#b0432b",
              background: "rgba(176,67,43,0.12)",
              padding: "10px 20px",
              alignSelf: "flex-start",
              borderRadius: 999,
            }}
          >
            {t("eyebrow")}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
