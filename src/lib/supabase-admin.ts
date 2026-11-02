import {createClient, type SupabaseClient} from "@supabase/supabase-js";

/**
 * Service-role client for writing curated content.
 *
 * Never import this into anything the browser can reach: the service role
 * bypasses row-level security entirely.
 */
export function createAdminClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must both be set.",
    );
  }

  return createClient(url, key, {
    auth: {persistSession: false, autoRefreshToken: false},
  });
}

/** Read-only client for request-time retrieval. Honours row-level security. */
export function createReadClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: {persistSession: false, autoRefreshToken: false},
  });
}
