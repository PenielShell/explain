import type {NextConfig} from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // Set by `next upgrade --agent=security` when moving 16.4.0 -> 16.4.3 to
  // clear a published advisory. It records that the upgrade was applied, so
  // the CLI stops interrupting builds to ask for it.
  experimental: {agentUpgrade: "security"},
  // `cacheComponents` (and the `partialPrefetching` that builds on it) are
  // deliberately left off. With them on, an unmatched path under a locale can
  // only return either a 404 status with an empty body or translated copy with
  // a 200 status — see the "404 handling" note in the README.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Points next-intl at `src/i18n/request.ts`
const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
