import Anthropic from "@anthropic-ai/sdk";
import {zodOutputFormat} from "@anthropic-ai/sdk/helpers/zod";
import {z} from "zod";
import {requireUser} from "@/lib/api-auth";
import {CHAT_SYSTEM_PROMPT, buildLetterContext} from "@/lib/letter-context";
import {getLetter} from "@/lib/letters-repo";
import {resolveLocale} from "@/lib/explain-request";

export const maxDuration = 60;

const MAX_QUESTION_CHARS = 1000;

const answerSchema = z.object({
  answer: z
    .string()
    .describe(
      "The answer, in the reader's language. Two or three plain sentences. If the letter and sources do not answer it, say so and suggest who can.",
    ),
  answered: z
    .boolean()
    .describe(
      "False when the letter and the provided sources do not contain the answer.",
    ),
  citations: z
    .array(z.string())
    .describe(
      "URLs copied exactly from the url attribute of the <source> blocks that support this answer. Empty if none do.",
    ),
});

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

  let body: {question?: unknown; locale?: unknown};
  try {
    body = await request.json();
  } catch {
    return Response.json({error: "Body must be JSON."}, {status: 400});
  }

  const question =
    typeof body.question === "string" ? body.question.trim() : "";

  if (question.length === 0) {
    return Response.json(
      {error: "Ask a question.", code: "no_question"},
      {status: 400},
    );
  }

  if (question.length > MAX_QUESTION_CHARS) {
    return Response.json(
      {error: `Keep it under ${MAX_QUESTION_CHARS} characters.`, code: "too_long"},
      {status: 413},
    );
  }

  const locale = resolveLocale(body.locale);
  const letter = await getLetter(auth.context.supabase, id);
  if (!letter) return Response.json({error: "Not found."}, {status: 404});

  const context = await buildLetterContext(
    auth.context.supabase,
    letter,
    question,
  );

  // Prior turns, so a follow-up to a follow-up makes sense.
  const {data: history} = await auth.context.supabase
    .from("letter_messages")
    .select("role, content")
    .eq("letter_id", id)
    .order("created_at", {ascending: true})
    .limit(20);

  const client = new Anthropic();

  try {
    const response = await client.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2048,
      output_config: {effort: "low", format: zodOutputFormat(answerSchema)},
      system: CHAT_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            context.letterBlock,
            context.sourcesBlock
              ? `Official passages you may cite:\n\n${context.sourcesBlock}`
              : "No official passages were found for this question. Answer from the letter alone, cite nothing, and say if the letter does not answer it.",
          ].join("\n\n"),
        },
        ...(history ?? []).map((message) => ({
          role: message.role as "user" | "assistant",
          content: message.content,
        })),
        {
          role: "user",
          content: `Question (answer in the language with the BCP 47 tag "${locale}"): ${question}`,
        },
      ],
    });

    if (response.stop_reason === "refusal") {
      return Response.json(
        {error: "Claude declined to answer.", code: "declined"},
        {status: 422},
      );
    }

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    const parsed = answerSchema.safeParse(safeJson(text));
    if (!parsed.success) {
      return Response.json(
        {error: "Could not read an answer.", code: "invalid_result"},
        {status: 502},
      );
    }

    // Same guard as the analysis: a citation we did not supply is dropped.
    const citations = parsed.data.citations.filter((url) =>
      context.allowedUrls.has(url),
    );

    // Persisted after the fact, so a failed answer leaves no half-conversation.
    //
    // `citations` is set on BOTH rows on purpose. PostgREST normalises the
    // column list across a bulk insert, so a row that omits a column another
    // row supplies is sent as an explicit NULL - which the NOT NULL default
    // does not rescue. Omitting it on the question row failed every insert.
    const {error: messageError} = await auth.context.supabase
      .from("letter_messages")
      .insert([
        {letter_id: id, role: "user", content: question, citations: []},
        {
          letter_id: id,
          role: "assistant",
          content: parsed.data.answer,
          citations,
        },
      ]);

    if (messageError) {
      // The answer is good; only the transcript failed. Return it rather than
      // throwing away a paid-for response, but say the history is incomplete.
      console.error("[chat] could not store the exchange", messageError.message);
    }

    return Response.json({
      answer: parsed.data.answer,
      answered: parsed.data.answered,
      citations,
      sourcesConsulted: context.sourceCount,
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

/** Prior turns, for rendering the conversation. */
export async function GET(
  _request: Request,
  {params}: {params: Promise<{id: string}>},
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const {id} = await params;
  const {data, error} = await auth.context.supabase
    .from("letter_messages")
    .select("id, role, content, citations, created_at")
    .eq("letter_id", id)
    .order("created_at", {ascending: true});

  if (error) {
    return Response.json({error: error.message}, {status: 500});
  }

  return Response.json({messages: data ?? []});
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
