import {cache} from "react";
import {createServerClient} from "@supabase/ssr";
import {cookies} from "next/headers";
import type {SupabaseClient} from "@supabase/supabase-js";

function requireConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY must both be set.");
  }
  return {url, key};
}

export function isAuthConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
}

/**
 * Request-scoped client that reads the signed-in user from cookies.
 *
 * Every query made through it is subject to row-level security, so a bug here
 * cannot leak one user's letters to another.
 */
export async function createServerSupabase(): Promise<SupabaseClient> {
  const {url, key} = requireConfig();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const {name, value, options} of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies. The proxy refreshes the
          // session instead, so there is nothing to do here.
        }
      },
    },
  });
}

/**
 * The signed-in user, or null. Never throws on a missing session.
 *
 * Wrapped in React's `cache`, which dedupes by argument for the lifetime of
 * one request. Every page that renders SignedInBar already awaits this, and
 * the bar awaits it again - two serial round trips to Supabase per page, and
 * two chances to disagree if one of them failed. They now share one call.
 *
 * Note this is per-request only. Nothing is held between requests, so a
 * sign-out is still seen immediately by the next one.
 */
export const getCurrentUser = cache(async function getCurrentUser() {
  if (!isAuthConfigured()) return null;

  try {
    const supabase = await createServerSupabase();
    // getUser() revalidates against Supabase; getSession() would trust a
    // cookie the client could have tampered with.
    const {data, error} = await supabase.auth.getUser();
    if (error) return null;
    return data.user;
  } catch {
    return null;
  }
});
