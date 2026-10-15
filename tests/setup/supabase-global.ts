import {databasePrerequisites, isCI} from "../support/prerequisites";
import {resetLocalDatabase} from "../support/supabase";

/**
 * Runs once before the integration project.
 *
 * Gives every run the same throwaway database: the schema is rebuilt from
 * `supabase/migrations` and nothing survives from the previous run.
 */
export default function setup() {
  const {missing} = databasePrerequisites();

  if (missing.length > 0) {
    if (isCI) {
      // Fail the run rather than let it pass having skipped the database.
      throw new Error(
        `Cannot prepare the test database in CI:\n- ${missing.join("\n- ")}`,
      );
    }

    console.warn(
      `\n[supabase] skipping database tests:\n- ${missing.join("\n- ")}` +
        "\n[supabase] start the stack with `npm run db:start` (needs Docker).\n",
    );
    return;
  }

  console.log("[supabase] resetting the local database to current migrations");
  resetLocalDatabase();
}
