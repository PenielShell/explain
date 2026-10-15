import {getSupabaseTestEnv, resetLocalDatabase} from "../support/supabase";

/**
 * Runs once before the integration project.
 *
 * Gives every run the same throwaway database: the schema is rebuilt from
 * `supabase/migrations` and nothing survives from the previous run. When the
 * local stack isn't up, the database tests skip and the rest still run.
 */
export default function setup() {
  if (!getSupabaseTestEnv()) {
    console.warn(
      "\n[supabase] local stack not running - database tests will be skipped." +
        "\n[supabase] start it with `npm run db:start` (needs Docker).\n",
    );
    return;
  }

  console.log("[supabase] resetting the local database to current migrations");
  resetLocalDatabase();
}
