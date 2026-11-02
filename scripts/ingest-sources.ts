/**
 * Fetches every official page, chunks it, embeds it and stores it in pgvector.
 *
 * Run deliberately: it calls the embedding API and costs money. The monthly
 * workflow runs it to catch pages that have changed.
 *
 *   npm run sources:verify     # check the URLs only, free
 *   npm run sources:ingest     # fetch, chunk, embed, store
 *   npm run sources:ingest -- --force   # re-embed even if unchanged
 */
import "dotenv/config";

import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {chunkText} from "../src/lib/chunking";
import {embed, hasEmbeddingProvider} from "../src/lib/embeddings";
import {htmlToText} from "../src/lib/html-text";
import {flattenSources, type SourceManifest} from "../src/lib/source-corpus";
import {createAdminClient} from "../src/lib/supabase-admin";

const COUNTRY = "DE";

async function main() {
  if (!hasEmbeddingProvider()) {
    console.error(
      "VOYAGE_API_KEY is not set. Ingestion needs an embedding provider;\n" +
        "Claude has no embeddings endpoint. Set it in .env and re-run.",
    );
    process.exit(1);
  }

  const force = process.argv.includes("--force");
  const manifest: SourceManifest = JSON.parse(
    readFileSync("content/official-sources.json", "utf8"),
  );
  const sources = flattenSources(manifest);
  const supabase = createAdminClient();

  let embedded = 0;
  let skipped = 0;
  let failed = 0;

  for (const source of sources) {
    process.stdout.write(`${source.letterType} ${source.url}\n  `);

    let text: string;
    try {
      const response = await fetch(source.url, {
        redirect: "follow",
        headers: {"User-Agent": "explain-source-ingest/1.0"},
        signal: AbortSignal.timeout(30_000),
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType.includes("pdf")) {
        // PDFs need an extractor this pipeline doesn't have yet. Recorded as a
        // source so it can still be cited by URL, but not chunked.
        console.log("skipped: PDF extraction not implemented");
        skipped++;
        continue;
      }

      text = htmlToText(await response.text());
    } catch (error) {
      console.log(`FAILED: ${(error as Error).message}`);
      await supabase
        .from("sources")
        .update({fetch_error: (error as Error).message})
        .eq("url", source.url)
        .eq("country_code", COUNTRY);
      failed++;
      continue;
    }

    const hash = createHash("sha256").update(text).digest("hex");

    // Upsert the page row first; `sources` has a unique index on
    // (country_code, url) where url is not null.
    const {data: existing} = await supabase
      .from("sources")
      .select("id, content_hash")
      .eq("url", source.url)
      .eq("country_code", COUNTRY)
      .maybeSingle();

    if (existing && existing.content_hash === hash && !force) {
      console.log("unchanged");
      await supabase
        .from("sources")
        .update({retrieved_at: new Date().toISOString(), fetch_error: null})
        .eq("id", existing.id);
      skipped++;
      continue;
    }

    const row = {
      country_code: COUNTRY,
      url: source.url,
      title: source.label_de,
      publisher: source.publisher,
      letter_type: source.letterType,
      kind: source.url.includes("gesetze-im-internet.de")
        ? "law"
        : "agency_guidance",
      language: "de",
      content_hash: hash,
      fetch_error: null,
      retrieved_at: new Date().toISOString(),
    };

    const {data: saved, error: saveError} = existing
      ? await supabase
          .from("sources")
          .update(row)
          .eq("id", existing.id)
          .select("id")
          .single()
      : await supabase.from("sources").insert(row).select("id").single();

    if (saveError || !saved) {
      console.log(`FAILED to save source: ${saveError?.message}`);
      failed++;
      continue;
    }

    const chunks = chunkText(text);
    const vectors = await embed(
      chunks.map((chunk) => chunk.content),
      "document",
    );

    // Replace wholesale: chunk boundaries shift when a page changes, so
    // matching old chunks to new ones would be guesswork.
    await supabase.from("source_chunks").delete().eq("source_id", saved.id);

    const {error: chunkError} = await supabase.from("source_chunks").insert(
      chunks.map((chunk, index) => ({
        source_id: saved.id,
        letter_type: source.letterType,
        chunk_index: chunk.index,
        content: chunk.content,
        url: source.url,
        publisher: source.publisher,
        fetched_at: new Date().toISOString(),
        embedding: vectors[index],
      })),
    );

    if (chunkError) {
      console.log(`FAILED to save chunks: ${chunkError.message}`);
      failed++;
      continue;
    }

    console.log(`${chunks.length} chunks embedded`);
    embedded++;
  }

  console.log(
    `\n${embedded} page(s) embedded, ${skipped} skipped, ${failed} failed.`,
  );
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
