import {execFileSync} from "node:child_process";

export type SupabaseTestEnv = {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
};

function run(args: string[]): string {
  return execFileSync("npx", ["supabase", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/**
 * Reads the local stack's URL and keys from `supabase status`.
 *
 * Returns null when the stack isn't up - which is also the case when Docker
 * isn't installed - so the database tests can skip instead of failing.
 */
export function getSupabaseTestEnv(): SupabaseTestEnv | null {
  let output: string;
  try {
    output = run(["status", "-o", "env"]);
  } catch {
    return null;
  }

  const pick = (key: string) =>
    output.match(new RegExp(`^${key}="?([^"\\n]+)"?$`, "m"))?.[1];

  const url = pick("API_URL");
  const anonKey = pick("ANON_KEY");
  const serviceRoleKey = pick("SERVICE_ROLE_KEY");

  if (!url || !anonKey || !serviceRoleKey) return null;
  return {url, anonKey, serviceRoleKey};
}

/**
 * Resets the local database to the committed migrations.
 *
 * `--local` is passed explicitly and deliberately. This repo is linked to the
 * production Supabase project, and `supabase db reset --linked` would wipe it.
 */
export function resetLocalDatabase(): void {
  execFileSync("npx", ["supabase", "db", "reset", "--local"], {
    stdio: "inherit",
  });
}
