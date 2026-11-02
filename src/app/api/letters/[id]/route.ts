import {requireUser} from "@/lib/api-auth";
import {getLetter} from "@/lib/letters-repo";

export async function GET(
  _request: Request,
  {params}: {params: Promise<{id: string}>},
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const {id} = await params;
  const letter = await getLetter(auth.context.supabase, id);

  if (!letter) return Response.json({error: "Not found."}, {status: 404});
  return Response.json({letter});
}

/**
 * Deletes a letter for real.
 *
 * Everything hanging off it - deadlines, chat messages, source links, pending
 * reminders - goes with it by ON DELETE CASCADE. There is no soft-delete flag
 * and no archive table: "delete" means the row is gone.
 */
export async function DELETE(
  _request: Request,
  {params}: {params: Promise<{id: string}>},
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const {id} = await params;

  // RLS already restricts this to the caller's rows; selecting the id back
  // tells us whether anything was actually deleted.
  const {data, error} = await auth.context.supabase
    .from("letters")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) {
    return Response.json(
      {error: error.message, code: "delete_failed"},
      {status: 500},
    );
  }

  if (!data || data.length === 0) {
    return Response.json({error: "Not found."}, {status: 404});
  }

  return Response.json({deleted: id});
}
