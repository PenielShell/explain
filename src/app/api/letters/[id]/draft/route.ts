import Anthropic from "@anthropic-ai/sdk";
import {zodOutputFormat} from "@anthropic-ai/sdk/helpers/zod";
import {requireUser} from "@/lib/api-auth";
import {resolveLocale} from "@/lib/explain-request";
import {getLetter} from "@/lib/letters-repo";
import {
  ALLOWED_REPLY_TYPES,
  DRAFT_SYSTEM_PROMPT,
  replyDraftSchema,
  replyTypeSchema,
} from "@/lib/reply-guardrails";

export const maxDuration = 60;

/**
 * Drafts a neutral reply, or refuses.
 *
 * The requested type is validated against the allow-list before any model
 * call, so a client asking for "widerspruch" is turned away without spending
 * anything. The model is a second line of defence for a request that is
 * dressed up as an allowed type.
 */
export async function POST(
  request: Request,
  {params}: {params: Promise<{id: string}>},
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      {error: "ANTHROPIC_API_KEY is not set.", code: "no_api_key"},
      {status: 500},
    );
  }

  const {id} = await params;

  let body: {replyType?: unknown; notes?: unknown; locale?: unknown};
  try {
    body = await request.json();
  } catch {
    return Response.json({error: "Body must be JSON."}, {status: 400});
  }

  const replyType = replyTypeSchema.safeParse(body.replyType);
  if (!replyType.success) {
    return Response.json(
      {
        error: "That kind of reply is not available.",
        code: "type_not_allowed",
        allowed: ALLOWED_REPLY_TYPES,
      },
      {status: 422},
    );
  }

  const notes = typeof body.notes === "string" ? body.notes.slice(0, 1000) : "";
  const locale = resolveLocale(body.locale);

  const letter = await getLetter(auth.context.supabase, id);
  if (!letter) return Response.json({error: "Not found."}, {status: 404});

  const analysis = letter.analysis;
  const client = new Anthropic();

  try {
    const response = await client.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2048,
      output_config: {effort: "medium", format: zodOutputFormat(replyDraftSchema)},
      system: DRAFT_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            "<letter>",
            analysis?.letter_text?.trim() ||
              letter.explanation ||
              "(the text of this letter was not stored)",
            "</letter>",
            "",
            `Reference number: ${letter.reference_code ?? "(none printed)"}`,
            `Sender: ${letter.sender ?? "(unknown)"}`,
            `Deadline: ${letter.deadlines?.[0]?.due_on ?? analysis?.deadline_date ?? "(none stated)"}`,
            "",
            `Draft a reply of type: ${replyType.data}`,
            notes
              ? `What the reader told us: ${notes}`
              : "The reader gave no extra details, so use placeholders where something must be filled in.",
            "",
            `Write draft_official in the language the letter is written in. Write draft_translated in the language with the BCP 47 tag "${locale}", unless that is already the letter's language, in which case leave it empty. Write refusal_reason, if any, in that same language.`,
          ].join("\n"),
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      return Response.json(
        {error: "Claude declined this request.", code: "declined"},
        {status: 422},
      );
    }

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    let parsed;
    try {
      parsed = replyDraftSchema.safeParse(JSON.parse(text));
    } catch {
      return Response.json(
        {error: "Could not read a draft.", code: "invalid_result"},
        {status: 502},
      );
    }

    if (!parsed.success) {
      return Response.json(
        {error: "Could not read a draft.", code: "invalid_result"},
        {status: 502},
      );
    }

    const draft = parsed.data;

    // A refusal is a successful outcome, not an error: the reader is told why
    // and pointed somewhere useful.
    if (draft.refused) {
      return Response.json(
        {refused: true, reason: draft.refusal_reason},
        {status: 200},
      );
    }

    return Response.json({
      refused: false,
      replyType: draft.reply_type,
      subject: draft.subject,
      draftOfficial: draft.draft_official,
      draftTranslated: draft.draft_translated,
      placeholders: draft.placeholders,
    });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return Response.json(
        {error: "Rate limited.", code: "rate_limited"},
        {status: 429},
      );
    }
    return Response.json(
      {error: "Something went wrong.", code: "unknown"},
      {status: 502},
    );
  }
}
