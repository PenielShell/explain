import react from "@vitejs/plugin-react";
import {defineConfig} from "vitest/config";

// Pinned to vitest 4: vitest 5's optional `@vitest/browser-playwright` peer
// makes npm 10.8.2 crash while resolving peers ("Cannot read properties of
// null (reading 'edgesOut')"). Revisit once the repo's npm is newer.
export default defineConfig({
  plugins: [react()],
  // Resolves the `@/*` alias from tsconfig.json natively, no plugin needed.
  resolve: {tsconfigPaths: true},
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "happy-dom",
          include: ["tests/unit/**/*.test.{ts,tsx}"],
          setupFiles: ["tests/setup/unit.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          environment: "node",
          include: ["tests/integration/**/*.test.ts"],
          setupFiles: ["tests/setup/integration.ts"],
          globalSetup: ["tests/setup/supabase-global.ts"],
          // `supabase db reset` is not fast.
          hookTimeout: 180_000,
          testTimeout: 60_000,
        },
      },
    ],
  },
});
