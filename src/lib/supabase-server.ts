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

/** The signed-in user, or null. Never throws on a missing session. */
export async function getCurrentUser() {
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
}
