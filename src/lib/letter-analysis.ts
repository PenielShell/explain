import type Anthropic from "@anthropic-ai/sdk";
import {zodOutputFormat} from "@anthropic-ai/sdk/helpers/zod";
import {z} from "zod";

export const ANALYSIS_MODEL = "claude-opus-5-5";

export const URGENCY_LEVELS = ["none", "low", "medium", "high", "critical"] as const;

export const RISK_FLAGS = [
  "deadline_soon",
  "money_owed",
  "legal_consequence",
  "benefit_at_risk",
  "appeal_window",
  "personal_data_requested",
  "possible_scam",
] as const;

export type Urgency = (typeof URGENCY_LEVELS)[number];
export type RiskFlag = (typeof RISK_FLAGS)[number];

/**
 * The letter types the retrieval corpus covers, plus `other`.
 *
 * Written out as a literal tuple so Zod produces literal types; a test asserts
 * it still matches content/official-sources.json, which is what actually
 * decides whether retrieval can find anything for a key.
 */
export const LETTER_TYPE_KEYS = [
  "buergergeld_mitwirkung",
  "buergergeld_bescheid",
  "kindergeld_bescheid",
  "mahnbescheid",
  "rentenbescheid",
  "steuerbescheid",
  "rundfunkbeitrag",
  "zahlungsaufforderung",
  "widerspruch_sozialrecht",
  "bussgeldbescheid",
  "other",
] as const;

export type LetterTypeKey = (typeof LETTER_TYPE_KEYS)[number];

/**
 * Pass one. Deliberately tiny: it decides whether the scan is usable and what
 * to retrieve, so an unreadable photo costs one cheap call instead of a full
 * extraction.
 */
export const letterClassificationSchema = z.object({
  readable: z
    .boolean()
    .describe(
      "True only if you can read enough of the letter to work with it. False if it is blurry, cropped, too dark, upside down, or not a letter.",
    ),
  unreadable_reason: z
    .string()
    .nullable()
    .describe(
      "When readable is false, one short sentence saying what is wrong with the image, addressed to the person who took it. Null otherwise.",
    ),
  letter_type_key: z
    .enum(LETTER_TYPE_KEYS)
    .describe(
      "The closest matching type. Use 'other' rather than forcing a poor fit - a wrong type retrieves the wrong official guidance.",
    ),
  letter_type_label: z
    .string()
    .nullable()
    .describe("A short plain-language label for this letter, in German."),
  retrieval_query: z
    .string()
    .describe(
      "One German sentence describing what the reader needs to know, used to search official guidance. E.g. 'Frist für Widerspruch gegen Festsetzungsbescheid Rundfunkbeitrag'.",
    ),
});

export type LetterClassification = z.infer<typeof letterClassificationSchema>;

/**
 * What we ask Claude to extract from a letter.
 *
 * Two deliberate shapes:
 *
 * - `readable` and `unreadable_reason` come first. Field order in the schema
 *   steers generation order, so we learn the scan is useless before paying for
 *   the rest of the extraction - and the model has an honest way to say "I
 *   can't read this" instead of guessing at a blurry deadline.
 * - Deadline and amount are flat scalars rather than nested objects. Strict
 *   structured outputs require every property to be present, and a nullable
 *   nested object is a clumsier thing for a model to fill than two nullable
 *   fields.
 */
export const letterAnalysisSchema = z.object({
  readable: z
    .boolean()
    .describe(
      "True only if you can read enough of the letter to summarise it reliably. False if it is blurry, cropped, too dark, upside down, or not a letter at all.",
    ),
  unreadable_reason: z
    .string()
    .nullable()
    .describe(
      "When readable is false, one short sentence saying what is wrong with the image, addressed to the person who took it. Null when readable is true.",
    ),
  letter_text: z
    .string()
    .describe(
      "The letter transcribed verbatim, as printed, including the reference number and any dates. Keep the original language and wording - this is the record a follow-up question is answered from, so do not summarise, correct or translate it. Empty string if unreadable.",
    ),
  summary: z
    .string()
    .describe(
      "Two to four sentences in plain language: what this letter is and what it means for the reader. No jargon. Empty string if the letter is unreadable.",
    ),
  sender: z
    .string()
    .nullable()
    .describe("The authority or company that sent the letter, as printed."),
  letter_type: z
    .string()
    .nullable()
    .describe(
      "A short plain-language label, e.g. 'request for documents', 'payment demand', 'benefit decision'.",
    ),
  urgency: z
    .enum(URGENCY_LEVELS)
    .describe(
      "How soon the reader must act. 'critical' only when missing the deadline causes immediate loss of money or rights.",
    ),
  deadline_date: z
    .string()
    .nullable()
    .describe(
      "The deadline as an ISO 8601 date (YYYY-MM-DD). Null if the letter states no date. Never infer or estimate one.",
    ),
  deadline_description: z
    .string()
    .nullable()
    .describe("What must happen by the deadline, in one short phrase."),
  amount_value: z
    .number()
    .nullable()
    .describe("Any amount of money owed or at stake, as a number. Null if none."),
  amount_currency: z
    .string()
    .nullable()
    .describe("ISO 4217 code for amount_value, e.g. EUR. Null if no amount."),
  reference_number: z
    .string()
    .nullable()
    .describe(
      "The sender's own file, case or reference number, copied exactly as printed.",
    ),
  action_steps: z
    .array(
      z.object({
        step: z
          .string()
          .describe("One short, specific thing the reader should do."),
        citations: z
          .array(z.string())
          .describe(
            "URLs, copied exactly from the url attribute of the <source> blocks you were given, that support this step. Empty if no provided source supports it. Never cite a URL that was not provided.",
          ),
      }),
    )
    .describe(
      "Up to five concrete things the reader should do, in order. Empty if the letter needs no action.",
    ),
  grounded: z
    .boolean()
    .describe(
      "True only if at least one action step cites a provided source. False when you were given no sources, or none of them were relevant.",
    ),
  sources_note: z
    .string()
    .nullable()
    .describe(
      "When grounded is false, one short sentence telling the reader this answer is not backed by official guidance and they should check with the sender. Null when grounded is true.",
    ),
  risk_flags: z
    .array(z.enum(RISK_FLAGS))
    .describe(
      "Only flags the letter actually supports. Do not add a flag to be cautious.",
    ),
});

export type LetterAnalysis = z.infer<typeof letterAnalysisSchema>;

export const SYSTEM_PROMPT = `You read official letters - from government bodies,
authorities, insurers and utilities - and turn them into something an anxious
person can act on.

Rules:
- Extract only what the letter says. Never invent a deadline, an amount, a
  reference number or a consequence.
- If you cannot read the letter reliably, set readable to false and say why.
  Guessing at a deadline is worse than admitting the photo is unusable.
- Write the summary and the action steps in plain language, in the language you
  are asked to reply in.
- You are not giving legal advice, and you must not imply that you are.

About the sources you may be given:
- Cite only from the <source> blocks in the message. Copy their url attribute
  exactly. Never cite a URL that was not provided, and never cite one from
  memory.
- If the sources do not support a step, leave its citations empty rather than
  attaching a loosely related one.
- If none of the steps can be supported, set grounded to false and say so in
  sources_note. Saying "no official source covers this" is a correct and
  useful answer; inventing support is not.`;

/** Accepted uploads. HEIC is converted to JPEG in the browser before upload. */
export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ACCEPTED_PDF_TYPE = "application/pdf";

/**
 * Server-side ceiling, after the browser has already compressed images. The
 * Messages API caps a whole request at 32MB; this leaves generous headroom and
 * keeps one bad upload from blocking a serverless function.
 */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function isAcceptedType(mediaType: string): boolean {
  return (
    mediaType === ACCEPTED_PDF_TYPE ||
    (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(mediaType)
  );
}

/** Message keys under the `UploadError` namespace. */
export type UploadRejection = "badType" | "empty" | "tooLarge";

/**
 * Shared by the browser and the route, so the limits a reader is told about are
 * the limits actually enforced.
 */
export function validateUpload(file: {
  type: string;
  size: number;
}): UploadRejection | null {
  if (!isAcceptedType(file.type)) return "badType";
  if (file.size === 0) return "empty";
  if (file.size > MAX_UPLOAD_BYTES) return "tooLarge";
  return null;
}

/** Pass one: classify and decide what to retrieve. Cheap by design. */
export function buildClassificationRequest({
  mediaType,
  base64,
  locale,
}: {
  mediaType: string;
  base64: string;
  locale: string;
}) {
  return {
    model: ANALYSIS_MODEL,
    max_tokens: 1024,
    output_config: {
      effort: "low" as const,
      format: zodOutputFormat(letterClassificationSchema),
    },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user" as const,
        content: [
          documentBlock(mediaType, base64),
          {
            type: "text" as const,
            text: `Classify this letter and fill in the schema. Write unreadable_reason, if any, in the language with the BCP 47 tag "${locale}". Write retrieval_query in German regardless.`,
          },
        ],
      },
    ],
  };
}

/**
 * Pass two: the full extraction, grounded in whatever official passages
 * retrieval found.
 *
 * Shared with the fixture recorder so a recorded analysis always reflects what
 * the app actually asks for.
 */
export function buildAnalysisRequest({
  mediaType,
  base64,
  locale,
  sources,
}: {
  mediaType: string;
  base64: string;
  locale: string;
  /** Pre-rendered <source> blocks, or null when retrieval found nothing. */
  sources?: string | null;
}) {
  const sourceInstruction = sources
    ? `Here are passages from official pages. Cite them by their exact url attribute in the citations of each action step.\n\n${sources}`
    : "No official sources were found for this letter type. Set grounded to false, leave every citations array empty, and explain in sources_note that this answer is not backed by official guidance. Do not cite anything from memory.";

  return {
    model: ANALYSIS_MODEL,
    max_tokens: 4096,
    // Opus 5.5 always thinks; effort is the only dial, pinned rather than
    // inherited so a default change can't move cost or quality underneath us.
    output_config: {
      effort: "medium" as const,
      format: zodOutputFormat(letterAnalysisSchema),
    },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user" as const,
        content: [
          documentBlock(mediaType, base64),
          {
            type: "text" as const,
            text: `${sourceInstruction}\n\nRead the letter and fill in the schema. Write the summary, the action steps and any sources_note in the language with the BCP 47 tag "${locale}".`,
          },
        ],
      },
    ],
  };
}

function documentBlock(
  mediaType: string,
  base64: string,
): Anthropic.ContentBlockParam {
  return mediaType === ACCEPTED_PDF_TYPE
    ? {
        type: "document",
        source: {type: "base64", media_type: "application/pdf", data: base64},
      }
    : {
        type: "image",
        source: {
          type: "base64",
          media_type: mediaType as "image/jpeg" | "image/png" | "image/webp",
          data: base64,
        },
      };
}
