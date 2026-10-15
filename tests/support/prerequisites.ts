import {getSupabaseTestEnv, type SupabaseTestEnv} from "./supabase";

export type Prerequisites = {
  env: SupabaseTestEnv | null;
  missing: string[];
};

/**
 * What the database tests need before they can run.
 *
 * Locally a missing prerequisite means "skip" - not everyone has Docker. In CI
 * it means "fail": a green run that quietly skipped every database test is
 * worse than a red one, because it reports confidence nobody earned.
 */
export function databasePrerequisites(): Prerequisites {
  const env = getSupabaseTestEnv();
  const missing: string[] = [];

  if (!env) {
    missing.push("the local Supabase stack is not running (needs Docker)");
  }

  // supabase-js constructs a RealtimeClient eagerly, which looks for a global
  // WebSocket. Node only exposes one from v22.
  if (typeof globalThis.WebSocket === "undefined") {
    missing.push(
      `no global WebSocket - Node 22+ is required, this is ${process.version}`,
    );
  }

  return {env, missing};
}

export const isCI = Boolean(process.env.CI);
