/**
 * Checks every URL in content/official-sources.json.
 *
 * These are government pages about benefits, deadlines and fines. A URL that
 * looks plausible but 404s, or that quietly becomes a different page, sends a
 * worried reader to the wrong place - so nothing enters the corpus unverified,
 * and the monthly job re-runs this.
 */
import {readFileSync} from "node:fs";
import {htmlToText} from "../src/lib/html-text";
import {type SourceManifest, flattenSources} from "../src/lib/source-corpus";

async function main() {
  const manifest: SourceManifest = JSON.parse(
    readFileSync("content/official-sources.json", "utf8"),
  );
  const rows = flattenSources(manifest);

  console.log(
    `Checking ${rows.length} URLs across ${manifest.letterTypes.length} letter types\n`,
  );

  let failures = 0;

  for (const row of rows) {
    let status = 0;
    let text = "";
    let isPdf = false;

    try {
      const response = await fetch(row.url, {
        redirect: "follow",
        headers: {"User-Agent": "explain-source-check/1.0"},
        signal: AbortSignal.timeout(30_000),
      });
      status = response.status;
      isPdf = (response.headers.get("content-type") ?? "").includes("pdf");
      text = isPdf ? "" : htmlToText(await response.text());
    } catch (error) {
      console.log(
        `FAIL  ${row.letterType.padEnd(24)} ${row.url}\n      ${(error as Error).message}`,
      );
      failures++;
      continue;
    }

    const missing = (row.expect ?? []).filter((needle) => !text.includes(needle));

    if (status !== 200) {
      console.log(`FAIL  ${row.letterType.padEnd(24)} HTTP ${status}  ${row.url}`);
      failures++;
    } else if (missing.length > 0) {
      console.log(
        `DRIFT ${row.letterType.padEnd(24)} 200 but missing ${JSON.stringify(missing)}\n      ${row.url}`,
      );
      failures++;
    } else {
      console.log(
        `ok    ${row.letterType.padEnd(24)} ${isPdf ? "(pdf) " : ""}${row.url}`,
      );
    }
  }

  console.log(failures ? `\n${failures} problem(s)` : "\nAll URLs verified");
  process.exit(failures ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
