import {requireUser} from "@/lib/api-auth";
import {letterAnalysisSchema} from "@/lib/letter-analysis";
import {listLetters, persistLetter} from "@/lib/letters-repo";

/** Saves the analysis the reader just saw. */
export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  let body: {analysis?: unknown; letterTypeKey?: unknown; language?: unknown};
  try {
    body = await request.json();
  } catch {
    return Response.json({error: "Body must be JSON."}, {status: 400});
  }

  // Re-validated server-side: this arrives from the browser, which may have
  // held it in local storage for a while, or edited it.
  const parsed = letterAnalysisSchema.safeParse(body.analysis);
  if (!parsed.success) {
    return Response.json(
      {error: "That is not a valid analysis.", code: "bad_analysis"},
      {status: 400},
    );
  }

  try {
    const {id} = await persistLetter(auth.context.supabase, {
      userId: auth.context.user.id,
      analysis: parsed.data,
      letterTypeKey:
        typeof body.letterTypeKey === "string" ? body.letterTypeKey : null,
      language: typeof body.language === "string" ? body.language : null,
    });

    return Response.json({id}, {status: 201});
  } catch (error) {
    return Response.json(
      {error: (error as Error).message, code: "save_failed"},
      {status: 500},
    );
  }
}

/** The archive. `?q=` searches sender, title, reference, summary and the text. */
export async function GET(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const search = new URL(request.url).searchParams.get("q") ?? undefined;

  try {
    const letters = await listLetters(auth.context.supabase, {search});
    return Response.json({letters});
  } catch (error) {
    return Response.json(
      {error: (error as Error).message, code: "list_failed"},
      {status: 500},
    );
  }
}
