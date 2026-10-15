/**
 * Embeddings for the retrieval corpus.
 *
 * Anthropic has no embeddings endpoint, so this needs a separate provider.
 * Voyage is the default because it is what Anthropic recommends pairing with
 * Claude, and `voyage-3.5` is multilingual - which matters when the corpus and
 * the letters are German.
 *
 * Both sides of retrieval must use the same model: vectors from different
 * models are not comparable, and the column is fixed at 1024 dimensions, so
 * changing provider means a migration and a full re-ingest.
 */

export const EMBEDDING_MODEL = "voyage-3.5";
export const EMBEDDING_DIMENSIONS = 1024;

const VOYAGE_URL = "https://api.voyageai.com/v1/embeddings";

/** `document` for corpus text, `query` for a search - Voyage treats them
 *  differently and asymmetric embedding measurably improves retrieval. */
export type EmbeddingPurpose = "document" | "query";

export class MissingEmbeddingKeyError extends Error {
  constructor() {
    super(
      "VOYAGE_API_KEY is not set, so nothing can be embedded or retrieved.",
    );
    this.name = "MissingEmbeddingKeyError";
  }
}

export function hasEmbeddingProvider(): boolean {
  return Boolean(process.env.VOYAGE_API_KEY);
}

/**
 * Minimum gap between requests, raised when the API says we are going too
 * fast.
 *
 * Voyage's free tier allows 3 requests per minute. Rather than make that a
 * config flag nobody will set correctly, the first 429 teaches the process its
 * own pace for the rest of the run - fast on a paid key, patient on a free one.
 */
let minIntervalMs = 0;
let lastRequestAt = 0;

const RATE_LIMIT_INTERVAL_MS = 21_000;
const MAX_ATTEMPTS = 6;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function embed(
  texts: string[],
  purpose: EmbeddingPurpose,
): Promise<number[][]> {
  const key = process.env.VOYAGE_API_KEY;
  if (!key) throw new MissingEmbeddingKeyError();
  if (texts.length === 0) return [];

  for (let attempt = 1; ; attempt++) {
    const wait = lastRequestAt + minIntervalMs - Date.now();
    if (wait > 0) await sleep(wait);

    lastRequestAt = Date.now();
    const response = await requestEmbeddings(key, texts, purpose);

    if (response.status === 429 && attempt < MAX_ATTEMPTS) {
      // Learn the pace, then honour Retry-After if the API supplied one.
      minIntervalMs = RATE_LIMIT_INTERVAL_MS;
      const retryAfter = Number(response.headers.get("retry-after"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : RATE_LIMIT_INTERVAL_MS;

      console.warn(
        `[embeddings] rate limited; waiting ${Math.round(delay / 1000)}s (attempt ${attempt})`,
      );
      await sleep(delay);
      continue;
    }

    return await readEmbeddings(response, texts.length);
  }
}

async function requestEmbeddings(
  key: string,
  texts: string[],
  purpose: EmbeddingPurpose,
): Promise<Response> {
  return fetch(VOYAGE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: texts,
      model: EMBEDDING_MODEL,
      input_type: purpose,
      output_dimension: EMBEDDING_DIMENSIONS,
    }),
    signal: AbortSignal.timeout(60_000),
  });
}

async function readEmbeddings(
  response: Response,
  expected: number,
): Promise<number[][]> {
  if (!response.ok) {
    throw new Error(
      `Voyage returned ${response.status}: ${(await response.text()).slice(0, 300)}`,
    );
  }

  const payload = (await response.json()) as {
    data?: Array<{embedding?: number[]; index?: number}>;
  };

  const vectors = (payload.data ?? [])
    // The API documents ordering, but index is authoritative - a reordered
    // batch would silently attach each embedding to the wrong chunk.
    .slice()
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((row) => row.embedding);

  if (vectors.length !== expected || vectors.some((v) => !v)) {
    throw new Error(
      `Voyage returned ${vectors.length} embeddings for ${expected} inputs.`,
    );
  }

  for (const vector of vectors as number[][]) {
    if (vector.length !== EMBEDDING_DIMENSIONS) {
      throw new Error(
        `Expected ${EMBEDDING_DIMENSIONS} dimensions, got ${vector.length}. The source_chunks.embedding column would reject this.`,
      );
    }
  }

  return vectors as number[][];
}
