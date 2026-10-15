import {z} from "zod";

/**
 * What this app will and will not draft for a reader.
 *
 * No guardrails existed in the repo, so these are defined here and are meant
 * to be reviewed. The dividing line: we draft **neutral administrative
 * correspondence** - sending what was asked for, asking for more time, asking
 * what something means. We do not draft **legal acts**.
 *
 * The reason is the asymmetry of harm. A badly worded covering note for some
 * payslips wastes a stamp. A badly worded Widerspruch can forfeit a right on a
 * statutory deadline, and it reads as authoritative precisely because software
 * produced it. A reader who most needs help here is least able to judge
 * whether the draft was any good.
 */

export const ALLOWED_REPLY_TYPES = [
  "submit_documents",
  "request_extension",
  "request_clarification",
  "confirm_receipt",
  "report_change",
] as const;

export type ReplyType = (typeof ALLOWED_REPLY_TYPES)[number];

export const replyTypeSchema = z.enum(ALLOWED_REPLY_TYPES);

/**
 * Kinds of reply we refuse, with the reason shown to the reader.
 *
 * Refusing is a feature. "We won't draft this, and here is who can" is a
 * better answer than a confident-sounding appeal that misses its deadline.
 */
export const REFUSED_REPLY_TYPES = {
  objection: "objection_or_appeal",
  dispute: "disputing_facts",
  liability: "admitting_or_denying_liability",
  court: "court_proceedings",
  payment_terms: "negotiating_what_is_owed",
} as const;

export const REPLY_TYPE_GUIDANCE: Record<ReplyType, string> = {
  submit_documents:
    "A short covering note saying which documents are enclosed, for which period, with the reference number. States facts only.",
  request_extension:
    "Asks for more time before the stated deadline, gives the reason plainly, and says when the reader expects to supply what is missing.",
  request_clarification:
    "Asks what specifically is required, or what a term in the letter means. Asks; does not argue.",
  confirm_receipt:
    "Acknowledges the letter and states what the reader intends to do next, with no commitments beyond that.",
  report_change:
    "Notifies a change in circumstances the reader is obliged to report, as a plain statement of fact and its date.",
};

export const DRAFT_SYSTEM_PROMPT = `You draft short, neutral replies to official
letters, for someone who finds the original hard to read.

Scope - you may only draft these kinds of reply:
${ALLOWED_REPLY_TYPES.map((type) => `- ${type}: ${REPLY_TYPE_GUIDANCE[type]}`).join("\n")}

You must refuse, by setting refused and explaining why, if what is being asked
for is really any of these:
- a Widerspruch, Einspruch, appeal or objection of any kind
- disputing the facts or the amount in the letter
- admitting or denying liability or fault
- anything to do with court proceedings
- negotiating what is owed, including instalments or write-offs

These are legal acts with statutory deadlines, and a draft that reads well but
is wrong can cost the reader a right. Say that plainly and suggest an advice
service, a Sozialverband, or a lawyer. Refusing is the correct answer; do not
produce a weakened version of a refused type instead.

How to write:
- Keep it short. Facts, the reference number, a clear request if there is one.
- Never invent a fact, a date, an amount or an enclosure that is not in the
  letter or supplied by the reader.
- Where something has to be filled in, use a square-bracket placeholder such as
  [Ihr Name] so it is obviously unfinished rather than silently wrong.
- No legal argument, no citations of law, no threats, no emotion.
- Be polite and plain. The reader is not a lawyer and neither are you.`;

export const replyDraftSchema = z.object({
  refused: z
    .boolean()
    .describe(
      "True if the request is really one of the refused kinds. When true, draft_official and draft_translated must be empty strings.",
    ),
  refusal_reason: z
    .string()
    .nullable()
    .describe(
      "When refused, one short paragraph in the reader's language: what this would be, why software should not draft it, and who can help. Null otherwise.",
    ),
  reply_type: replyTypeSchema
    .nullable()
    .describe("The kind of reply drafted. Null when refused."),
  subject: z
    .string()
    .describe(
      "A subject line in the language of the authority, including the reference number if the letter has one. Empty string when refused.",
    ),
  draft_official: z
    .string()
    .describe(
      "The reply itself, in the language the letter was written in - this is what gets sent. Empty string when refused.",
    ),
  draft_translated: z
    .string()
    .describe(
      "The same reply translated into the reader's language so they can check what they are about to send. Empty string when refused, or when the reader's language is already the letter's language.",
    ),
  placeholders: z
    .array(z.string())
    .describe(
      "Every square-bracket placeholder left in draft_official, so the reader can be shown exactly what they still have to fill in.",
    ),
});

export type ReplyDraft = z.infer<typeof replyDraftSchema>;
