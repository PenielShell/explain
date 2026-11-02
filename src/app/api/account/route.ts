import {requireUser} from "@/lib/api-auth";
import {createAdminClient} from "@/lib/supabase-admin";

/**
 * Deletes the account and everything attached to it.
 *
 * Removing the auth user cascades through public.users to letters, deadlines,
 * chat messages, source links and any pending reminders - every foreign key in
 * that chain is ON DELETE CASCADE. There is no soft delete and no retention
 * copy, so this is not reversible, which is what "really delete" has to mean.
 */
export async function DELETE() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  let admin;
  try {
    // Deleting an auth user needs the service role; the user's own token
    // cannot do it.
    admin = createAdminClient();
  } catch {
    return Response.json(
      {
        error: "Account deletion is not configured on this deployment.",
        code: "no_service_role",
      },
      {status: 503},
    );
  }

  const userId = auth.context.user.id;

  // Sign out first: once the auth user is gone the refresh token is invalid
  // anyway, and this clears the cookies in the same response.
  await auth.context.supabase.auth.signOut();

  const {error} = await admin.auth.admin.deleteUser(userId);

  if (error) {
    return Response.json(
      {error: error.message, code: "delete_failed"},
      {status: 500},
    );
  }

  return Response.json({deleted: true});
}
