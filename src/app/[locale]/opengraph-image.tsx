import {ImageResponse} from "next/og";
import {getTranslations} from "next-intl/server";
import {hasLocale} from "next-intl";
import {routing} from "@/i18n/routing";

export const size = {width: 1200, height: 630};
export const contentType = "image/png";
export const alt = "Explain";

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
          background: "#35291f",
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
            background: "#f6efdd",
            padding: "64px 72px",
            borderRadius: 4,
            boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
          }}
        >
          <div
            style={{
              fontSize: 22,
              letterSpacing: 6,
              textTransform: "uppercase",
              color: "#8d7a63",
            }}
          >
            {tMeta("title")}
          </div>
          <div
            style={{
              marginTop: 28,
              fontSize: 68,
              lineHeight: 1.1,
              color: "#2a1f16",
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
              color: "#5b4a38",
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
              color: "#8f2f22",
              border: "3px solid #8f2f22",
              padding: "10px 20px",
              alignSelf: "flex-start",
              borderRadius: 3,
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
