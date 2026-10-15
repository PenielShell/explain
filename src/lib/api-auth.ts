import type {SupabaseClient, User} from "@supabase/supabase-js";
import {createServerSupabase, isAuthConfigured} from "@/lib/supabase-server";

export type AuthedRequest = {supabase: SupabaseClient; user: User};

/**
 * Resolves the signed-in user for a route, or the response to return instead.
 *
 * Returning the failure rather than throwing keeps every route's unauthorised
 * path identical and impossible to forget.
 */
export async function requireUser(): Promise<
  {ok: true; context: AuthedRequest} | {ok: false; response: Response}
> {
  if (!isAuthConfigured()) {
    return {
      ok: false,
      response: Response.json(
        {error: "Accounts are not configured.", code: "no_auth"},
        {status: 503},
      ),
    };
  }

  const supabase = await createServerSupabase();
  const {data, error} = await supabase.auth.getUser();

  if (error || !data.user) {
    return {
      ok: false,
      response: Response.json(
        {error: "Sign in to continue.", code: "unauthenticated"},
        {status: 401},
      ),
    };
  }

  return {ok: true, context: {supabase, user: data.user}};
}
