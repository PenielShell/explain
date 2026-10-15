/**
 * Inspects what retrieval actually returns, with similarity scores.
 *
 * Use it to tune `min_similarity`: too low and unrelated passages get cited,
 * too high and real guidance is dropped and every answer comes back ungrounded.
 *
 *   npm run sources:probe
 *   npm run sources:probe -- "Frist Widerspruch Rundfunkbeitrag" rundfunkbeitrag
 */
import "dotenv/config";

import {retrieveChunks} from "../src/lib/retrieval";
import {createAdminClient} from "../src/lib/supabase-admin";

const DEFAULT_QUERIES: Array<[string, string | null]> = [
  ["Frist für Widerspruch gegen Festsetzungsbescheid Rundfunkbeitrag", "rundfunkbeitrag"],
  ["Fehlende Einkommensnachweise nachreichen Frist Jobcenter", "buergergeld_mitwirkung"],
  ["Wie lange habe ich Zeit, einem Mahnbescheid zu widersprechen?", "mahnbescheid"],
  ["Einspruch gegen Steuerbescheid Frist", "steuerbescheid"],
  ["Widerspruch gegen Rentenbescheid einlegen", "rentenbescheid"],
  // A control: nothing in a corpus of German official letters should match.
  ["Wie backe ich einen Schokoladenkuchen?", null],
];

async function main() {
  const db = createAdminClient();
  const {data, error} = await db.from("source_chunks").select("letter_type");
  if (error) throw new Error(error.message);

  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    counts.set(row.letter_type, (counts.get(row.letter_type) ?? 0) + 1);
  }

  console.log(`corpus: ${(data ?? []).length} chunks`);
  for (const [type, count] of [...counts].sort()) {
    console.log(`  ${type.padEnd(26)} ${count}`);
  }

  const [queryArg, typeArg] = process.argv.slice(2);
  const queries: Array<[string, string | null]> = queryArg
    ? [[queryArg, typeArg ?? null]]
    : DEFAULT_QUERIES;

  for (const [query, letterType] of queries) {
    // minSimilarity 0 so the scores themselves are visible, which is the
    // point of a probe - the route applies the real threshold.
    const out = await retrieveChunks({query, letterType, limit: 3, minSimilarity: 0});

    console.log(
      `\nQ: ${query}\n   type=${letterType ?? "(any)"} reason=${out.reason} hits=${out.chunks.length}`,
    );
    for (const chunk of out.chunks) {
      const host = new URL(chunk.url).host.replace(/^www\./, "");
      const snippet = chunk.content.replace(/\s+/g, " ").slice(0, 88);
      console.log(`   ${chunk.similarity.toFixed(3)}  ${host.padEnd(28)} ${snippet}...`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
