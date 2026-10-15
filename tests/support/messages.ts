import {readFileSync} from "node:fs";
import {join} from "node:path";

export const MESSAGES_DIR = join(process.cwd(), "messages");

export function loadCatalogue(locale: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8"));
}

/** Every leaf key, dot-joined: `HomePage.title`. */
export function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];

  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

export function valueAt(catalogue: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (node, key) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[key]
          : undefined,
      catalogue,
    );
}

/**
 * The ICU arguments a message takes, e.g. `count` for
 * `{count, plural, one {# thing} other {# things}}`.
 *
 * Depth-aware on purpose: a naive regex also matches the nested `{English}` in
 * a `select`, and would report it as an argument.
 */
export function icuArguments(message: string): string[] {
  const args = new Set<string>();
  let depth = 0;

  for (let i = 0; i < message.length; i++) {
    const char = message[i];

    if (char === "}") {
      depth--;
      continue;
    }

    if (char !== "{") continue;

    if (depth > 0) {
      depth++;
      continue;
    }

    // At depth 0: read the argument name up to `,` or the closing brace.
    const rest = message.slice(i + 1);
    const name = rest.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*[,}]/)?.[1];
    if (name) args.add(name);
    depth++;
  }

  return [...args].sort();
}
