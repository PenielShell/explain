import {embed, hasEmbeddingProvider} from "@/lib/embeddings";
import {createReadClient} from "@/lib/supabase-admin";

export type RetrievedChunk = {
  id: string;
  letter_type: string;
  content: string;
  url: string;
  publisher: string | null;
  fetched_at: string;
  similarity: number;
};

export type RetrievalOutcome = {
  chunks: RetrievedChunk[];
  /** Why retrieval produced nothing, when it produced nothing. */
  reason: null | "no_provider" | "no_database" | "no_match" | "error";
};

/**
 * Finds official passages for a letter type.
 *
 * Returning an explicit reason rather than an empty array matters: the UI has
 * to tell the reader "we found no official source for this" instead of
 * quietly presenting unsourced advice as if it were grounded.
 */
export async function retrieveChunks({
  query,
  letterType,
  limit = 6,
  // Tuned against the real corpus with `npm run sources:probe`: on-topic
  // German queries score 0.53-0.66 against their own letter type, while an
  // off-topic control ("how do I bake a chocolate cake?") tops out at 0.33.
  // 0.45 sits in that gap - high enough to reject noise, low enough to keep
  // the weakest real match (0.53). Re-run the probe if the corpus changes.
  minSimilarity = 0.45,
}: {
  query: string;
  letterType: string | null;
  limit?: number;
  minSimilarity?: number;
}): Promise<RetrievalOutcome> {
  if (!hasEmbeddingProvider()) return {chunks: [], reason: "no_provider"};

  const client = createReadClient();
  if (!client) return {chunks: [], reason: "no_database"};

  try {
    const [vector] = await embed([query], "query");

    const {data, error} = await client.rpc("match_source_chunks", {
      query_embedding: vector,
      match_letter_type: letterType,
      match_count: limit,
      min_similarity: minSimilarity,
    });

    if (error) {
      console.error("[retrieval] match_source_chunks failed", error.message);
      return {chunks: [], reason: "error"};
    }

    const chunks = (data ?? []) as RetrievedChunk[];
    return {chunks, reason: chunks.length > 0 ? null : "no_match"};
  } catch (error) {
    console.error("[retrieval] failed", (error as Error).message);
    return {chunks: [], reason: "error"};
  }
}

/** Renders retrieved chunks as the context block Claude is told to cite. */
export function formatChunksForPrompt(chunks: RetrievedChunk[]): string {
  return chunks
    .map((chunk, index) => {
      const fetched = chunk.fetched_at.slice(0, 10);
      return [
        `<source index="${index + 1}" url="${chunk.url}" publisher="${
          chunk.publisher ?? "unknown"
        }" retrieved="${fetched}">`,
        chunk.content,
        "</source>",
      ].join("\n");
    })
    .join("\n\n");
}
