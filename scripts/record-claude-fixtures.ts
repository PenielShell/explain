/**
 * Records real Claude responses for the example letters.
 *
 * Run this deliberately, not in CI: it calls the API and costs money. The
 * recorded fixtures let the test suite exercise the route for free and get the
 * same answer every time.
 *
 *   npm run fixtures:record            # all letters
 *   npm run fixtures:record -- --only de-payment-demand
 */
import "dotenv/config";

import {mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {join} from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import {buildExplainRequest, resolveLocale} from "../src/lib/explain-request";
import {buildAnalysisRequest} from "../src/lib/letter-analysis";

type ExampleLetter = {
  slug: string;
  locale: string;
  description: string;
  text: string;
};

const ROOT = process.cwd();
const LETTERS = join(ROOT, "tests/fixtures/letters.json");
const OUT_DIR = join(ROOT, "tests/fixtures/claude");
const DOCUMENTS = join(ROOT, "tests/fixtures/documents.json");
const DOCUMENT_DIR = join(ROOT, "tests/fixtures/documents");
const ANALYSIS_OUT_DIR = join(ROOT, "tests/fixtures/analysis");

// Opus 5.5, USD per million tokens. Only used to print what a run cost.
const INPUT_USD_PER_MTOK = 4;
const OUTPUT_USD_PER_MTOK = 20;

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set. Put it in .env first.");
    process.exit(1);
  }

  const onlyIndex = process.argv.indexOf("--only");
  const only = onlyIndex === -1 ? null : process.argv[onlyIndex + 1];

  const letters: ExampleLetter[] = JSON.parse(readFileSync(LETTERS, "utf8"));
  const selected = only
    ? letters.filter((letter) => letter.slug === only)
    : letters;

  if (selected.length === 0) {
    console.error(
      `No letter matches --only ${only}. Known slugs: ${letters
        .map((letter) => letter.slug)
        .join(", ")}`,
    );
    process.exit(1);
  }

  mkdirSync(OUT_DIR, {recursive: true});
  const client = new Anthropic();

  let inputTokens = 0;
  let outputTokens = 0;

  for (const letter of selected) {
    const locale = resolveLocale(letter.locale);
    process.stdout.write(`recording ${letter.slug} (${locale}) ... `);

    const response = await client.beta.messages.create(
      buildExplainRequest({text: letter.text, locale}),
    );

    inputTokens += response.usage.input_tokens;
    outputTokens += response.usage.output_tokens;

    writeFileSync(
      join(OUT_DIR, `${letter.slug}.json`),
      `${JSON.stringify(
        {
          slug: letter.slug,
          description: letter.description,
          recordedAt: new Date().toISOString(),
          request: {locale, text: letter.text},
          response,
        },
        null,
        2,
      )}\n`,
    );

    console.log(
      `${response.usage.input_tokens} in / ${response.usage.output_tokens} out`,
    );
  }

  // Document analyses: the image/PDF path through the analyze route.
  type ExampleDocument = {
    slug: string;
    file: string;
    mediaType: string;
    locale: string;
    description: string;
  };

  const documents: ExampleDocument[] = JSON.parse(
    readFileSync(DOCUMENTS, "utf8"),
  );
  const selectedDocuments = only
    ? documents.filter((document) => document.slug === only)
    : documents;

  if (selectedDocuments.length > 0) {
    mkdirSync(ANALYSIS_OUT_DIR, {recursive: true});
  }

  for (const document of selectedDocuments) {
    const locale = resolveLocale(document.locale);
    process.stdout.write(`recording ${document.slug} (${locale}) ... `);

    const base64 = readFileSync(join(DOCUMENT_DIR, document.file)).toString(
      "base64",
    );

    // Streamed, like the route, so the recorded message is the same shape.
    const stream = client.messages.stream(
      buildAnalysisRequest({mediaType: document.mediaType, base64, locale}),
    );
    const message = await stream.finalMessage();

    inputTokens += message.usage.input_tokens;
    outputTokens += message.usage.output_tokens;

    const text = message.content
      .filter((block) => block.type === "text")
      .map((block) => (block as {text: string}).text)
      .join("");

    writeFileSync(
      join(ANALYSIS_OUT_DIR, `${document.slug}.json`),
      `${JSON.stringify(
        {
          slug: document.slug,
          description: document.description,
          recordedAt: new Date().toISOString(),
          request: {locale, mediaType: document.mediaType, file: document.file},
          model: message.model,
          stopReason: message.stop_reason,
          usage: {
            inputTokens: message.usage.input_tokens,
            outputTokens: message.usage.output_tokens,
          },
          // The raw JSON the model produced, so a test can replay the exact
          // text the route parses.
          rawText: text,
          analysis: JSON.parse(text),
        },
        null,
        2,
      )}\n`,
    );

    console.log(
      `${message.usage.input_tokens} in / ${message.usage.output_tokens} out`,
    );
  }

  const cost =
    (inputTokens / 1e6) * INPUT_USD_PER_MTOK +
    (outputTokens / 1e6) * OUTPUT_USD_PER_MTOK;

  console.log(
    `\nRecorded ${selected.length + selectedDocuments.length} fixture(s). ` +
      `${inputTokens} input + ${outputTokens} output tokens, about $${cost.toFixed(4)}.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
