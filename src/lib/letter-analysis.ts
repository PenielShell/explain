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
    .array(z.string())
    .describe(
      "Up to five concrete things the reader should do, in order, each one short and specific. Empty if the letter needs no action.",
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
- You are not giving legal advice, and you must not imply that you are.`;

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

/**
 * The request the analyze route sends.
 *
 * Shared with the fixture recorder so a recorded analysis always reflects what
 * the app actually asks for - the same reason `buildExplainRequest` exists.
 */
export function buildAnalysisRequest({
  mediaType,
  base64,
  locale,
}: {
  mediaType: string;
  base64: string;
  locale: string;
}) {
  const document: Anthropic.ContentBlockParam =
    mediaType === ACCEPTED_PDF_TYPE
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
          document,
          {
            type: "text" as const,
            text: `Read this letter and fill in the schema. Write the summary, the action steps and any unreadable_reason in the language with the BCP 47 tag "${locale}".`,
          },
        ],
      },
    ],
  };
}
