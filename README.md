# Explain

A Next.js 16 app (App Router) in TypeScript, styled with Tailwind CSS v4, with UI
translations wired in from the first commit via [`next-intl`](https://next-intl.dev).

## Getting started

Needs **Node 22 or newer** (`.nvmrc` pins it; `nvm use` picks it up).

```bash
npm install
npm run dev
```

Open http://localhost:3000 — you'll be redirected to a locale prefix, either
`/en` or `/de`, chosen from your browser's `Accept-Language` header.

English is the default locale; German is the second. Both are listed in
`src/i18n/routing.ts`, in the order the locale switcher shows them.

| Script          | Purpose                                   |
| --------------- | ----------------------------------------- |
| `npm run dev`   | Dev server (Turbopack)                    |
| `npm run build` | Production build, prerenders every locale |
| `npm run start` | Serve the production build                |
| `npm run lint`  | ESLint                                    |

## How i18n is set up

Locales live in the URL as a `[locale]` segment, so every language is a real,
statically prerendered, indexable page.

```
messages/
  en.json  de.json              ← translation catalogues, one per locale
src/
  i18n/
    routing.ts                  ← the list of locales + the default
    navigation.ts               ← locale-aware Link / useRouter / usePathname
    request.ts                  ← resolves the locale, loads its messages
  proxy.ts                      ← locale negotiation + redirects
  app/
    [locale]/
      layout.tsx                ← the root layout (sets <html lang>)
      page.tsx
    global-not-found.tsx        ← the translated 404 document
  components/
    locale-switcher.tsx
  global.d.ts                   ← makes message keys type-checked
```

A few deliberate choices worth knowing about:

- **There is no `src/app/layout.tsx`.** `src/app/[locale]/layout.tsx` *is* the root
  layout. A pass-through layout above it would shadow it and stop
  `next/root-params` from reading the locale.
- **`src/proxy.ts`, not `middleware.ts`.** Next.js 16 renamed the file.
- **No `setRequestLocale` calls.** On Next.js 16.3+, `request.ts` reads the locale
  through `next/root-params`, which keeps pages static without that bookkeeping.
  It still accepts an explicit `locale` argument, which is how Route Handlers,
  Server Actions and `global-not-found.tsx` (where root params aren't readable)
  pass one in.
- **`cacheComponents` is off.** `create-next-app` enables it, but it can't
  coexist with a correct localized 404 — see below.

### Using translations

```tsx
import {useTranslations} from "next-intl";

export default function Page() {
  const t = useTranslations("HomePage");
  return <h1>{t("title")}</h1>;
}
```

This works in Server *and* Client Components. Keys are checked against
`messages/en.json` at compile time, so a typo or a key you forgot to add fails
`npm run build`.

ICU syntax is available, and formatting is locale-aware — `1,284` in English,
`1.284` in German — with plural categories resolved per language rather than
hardcoded:

```json
"stat": "{count, plural, =0 {No explanations yet} one {# explanation generated} other {# explanations generated}}"
```

Both locale pages are prerendered at build time, so anything non-deterministic
at render time (most commonly `new Date()`) freezes at whatever the build saw.
Format fixed dates instead — see `LAST_UPDATED` in `app/[locale]/page.tsx`.

### Adding a locale

1. Add the code to `locales` in `src/i18n/routing.ts`.
2. Copy `messages/en.json` to `messages/<code>.json` and translate the values.
3. Add a label for it to the `LocaleSwitcher.locale` message in **every**
   catalogue. Use the language's own name (`Deutsch`, not `German`) so readers
   can find it while the UI is still in another language.

Nothing else needs touching: the switcher, the proxy, `generateStaticParams` and
the build all read from that one list.

### Linking between pages

Import `Link` from `@/i18n/navigation` rather than `next/link` so the active
locale prefix is preserved:

```tsx
import {Link} from "@/i18n/navigation";

<Link href="/about">About</Link>; // → /de/about for a German reader
```

To show the default locale without a prefix (`/` instead of `/en`), set
`localePrefix: "as-needed"` in `src/i18n/routing.ts`.

### 404 handling

`app/global-not-found.tsx` owns the whole 404 document, `<html>` included. It
sits outside the `[locale]` segment and so cannot read the locale from the
route, so `proxy.ts` passes it down as an `x-app-locale` request header.

This is deliberate, and it's why two tempting alternatives aren't used:

- **A `[locale]/not-found.tsx` boundary** renders its translated text only into
  the client-side payload. Because the root layout lives *inside* `[locale]`,
  Next.js has no document shell to use when `notFound()` is thrown and falls
  back to a bare `<html id="__next_error__">` — no `lang` attribute and no
  server-rendered body.
- **`cacheComponents: true`** forces a choice between a 404 status with an empty
  prerendered shell, or (with `connection()` + `instant = false`) translated
  content served with a `200`, because the response headers flush before
  `notFound()` throws.

The current setup returns a 404 status, a server-rendered body and a correct
`<html lang>` for every locale. Worth re-checking if you ever turn
`cacheComponents` back on.

## Database (Supabase)

### Region

The live project is **`explain-fra` (`yowonzhgujyaikdxnuzc`) in `eu-central-1`
(Frankfurt)**.

Frankfurt because Germany is the launch market and expansion is EU-only: letter
contents are personal data and never leave the EU, and Frankfurt is the
lowest-latency EU region for German users — roughly 5–15 ms from Germany versus
25–35 ms from Ireland, which compounds over several round trips per request.

Supabase fixes a project's region at creation and **cannot change it
afterwards**, so moving means creating a new project and re-running `db push`.
That is cheap while the database is empty and expensive once it holds user data.

It is called `explain-fra` only because Supabase refuses duplicate project
names within an organisation and an older `explain` still existed when it was
created. Rename it to `explain` in the dashboard once that one is gone.

### Creating it

All three migrations are applied. These are the steps that produced the
project, for reference or for recreating it in another region:

```bash
npx supabase login                       # browser flow, once
npx supabase orgs list                   # grab your --org-id
npx supabase projects create explain \
  --org-id <org-id> \
  --region eu-central-1 \
  --db-password '<a strong password>'   # kept in supabase/.env.local (gitignored)

npx supabase link --project-ref <project-ref>
npx supabase db push                     # applies supabase/migrations in order
```

Verified after pushing: 28 country rows with only `DE` active, the `EU` row
present, anonymous reads blocked on `users`, `letters` and `deadlines`, and an
anonymous insert into `countries` rejected with `42501`.

### Schema

```
countries ──┬──< users
            ├──< letters ──< deadlines
            └──< sources
                    └──< letter_sources >── letters
```

| Table            | Purpose                                                          |
| ---------------- | ---------------------------------------------------------------- |
| `countries`      | ISO 3166-1 alpha-2 reference data, plus an `EU` row              |
| `users`          | Profile per `auth.users` row; owns a locale preference           |
| `letters`        | An official letter to explain — **`country_code` is NOT NULL**   |
| `deadlines`      | Dated obligations found in a letter                              |
| `sources`        | Curated authoritative references — **`country_code` is NOT NULL** |
| `letter_sources` | Which sources an explanation cites (many-to-many)                |

Design decisions behind it:

- **Countries are a table, not a Postgres enum.** Adding an EU country is an
  `INSERT`, or a flip of `is_active`, with no migration and no deploy. An enum
  would need `ALTER TYPE` every time.
- **All 27 EU members are already seeded**, inactive. `is_active = false` means
  "known but not launched", so the country list is ready before the market is.
  Only `DE` is active.
- **`EU` is stored as a country code.** It is an ISO 3166-1 exceptional
  reservation, and it lets a Union-wide regulation be tagged in `sources`
  without belonging to one member state. It stays inactive — there is no such
  thing as an EU letter.
- **`letter_sources` is many-to-many, and deliberately not country-constrained**,
  so one EU regulation can back letters from several countries.
- **`deadlines.user_id` is derived by trigger** from the parent letter, never
  taken from the client. That keeps the RLS policy a plain column comparison
  instead of a join. A row aimed at someone else's letter picks up *their* id
  and is then rejected by the `WITH CHECK`, which runs after `BEFORE` triggers.
- **Reference data lives in a migration, not `seed.sql`.** `seed.sql` only runs
  on a local `supabase db reset`, so countries would be missing in production
  and every letter insert would fail its foreign key.

### Row-level security

RLS is enabled on all six tables. Users reach only their own `users`, `letters`,
`deadlines` and `letter_sources` rows. `countries` and `sources` are world-
readable but have **no** write policy, so they are editable only via the service
role — they are curated content, not user data.

### Adding an EU country later

```sql
update public.countries set is_active = true where code = 'AT';
```

Then add a UI locale for it if there isn't one — see "Adding a locale" above.
The two lists are intentionally separate: `countries.default_locale` maps a
country to a UI language, and several countries share one (`AT` and `DE` both
use `de`).

### State

Applied to the live project and checked through the REST API, as above. The
local stack (`supabase start`, `supabase db reset`, `supabase db dump`) needs
Docker, which is not installed here, so local iteration on migrations will need
Docker Desktop or Podman first.

## Claude API

### The key

`ANTHROPIC_API_KEY` is read from the server environment. It deliberately has no
`NEXT_PUBLIC_` prefix, so Next.js never inlines it into the browser bundle, and
`src/app/api/explain/route.ts` is the only module that touches it.

- **Locally:** in `.env`, which `.gitignore` excludes. `.env.example` documents
  the variable and is the one `.env*` file that *is* committed.
- **On Vercel:** stored as a Secret for Production and Preview
  (`vercel env ls` to confirm). Not set for Development — local `.env` covers
  that. Changing it needs a redeploy to take effect.

Never pass the key to the client, and don't read it from a Client Component —
`new Anthropic()` picks it up from the environment on its own.

### The route

`POST /api/explain` takes a letter and returns a plain-language explanation.

```bash
curl -s -X POST http://localhost:3000/api/explain \
  -H "Content-Type: application/json" \
  -d '{"locale":"de","text":"Sehr geehrte Frau Muster, ..."}'
```

```jsonc
{
  "explanation": "**Was ist das?** ...",
  "locale": "de",
  "model": "claude-opus-5-5",
  "stopReason": "end_turn",
  "usage": { "inputTokens": 462, "outputTokens": 777 }
}
```

`GET /api/explain` is a config check: it reports whether the key is present
**without** calling the API, so it costs nothing to hit.

| Status | When |
| ------ | ---- |
| 400    | body isn't JSON, or `text` is missing/empty |
| 413    | `text` is over 20,000 characters |
| 422    | a safety classifier declined the request |
| 429    | rate limited |
| 500    | `ANTHROPIC_API_KEY` missing or rejected |
| 502    | Claude API unreachable or erroring |

Every validation failure returns before any API call, so bad input never costs
anything.

Notes on the request itself:

- **Model is `claude-opus-5-5`.** Thinking is always on for it, so the
  `thinking` parameter is omitted. Its effort default is `medium`, set
  explicitly here so a future default change can't silently move it.
- **Server-side refusal fallbacks are enabled** (`fallbacks: "default"`). If a
  safety classifier declines, the API retries the same request on a fallback
  model within the same call, and bills the rescue at that model's rates. Drop
  the `fallbacks` and `betas` fields to turn this off.
- **`maxDuration` is 60s.** A non-streaming Opus call took ~8s for a short
  letter; the Vercel default would be tight for a long one.
- **It does not stream.** Fine for a test route. For production, and
  particularly for long letters, switch to `client.beta.messages.stream(...)`
  with `.finalMessage()` so neither the SDK nor the function times out.
- `locale` is validated against `src/i18n/routing.ts` and falls back to the
  default locale, so the explanation comes back in the reader's language.

## Reading a letter

`/{locale}/letters/new` is the main flow: photograph a letter or upload a PDF,
and get back a summary, a highlighted deadline and a checklist.

### Upload

`src/components/letter-upload.tsx`. Two file inputs rather than one: the first
carries `capture="environment"` so a phone opens the rear camera directly, the
second is a normal picker for a PDF or an existing photo.

Photos are resized in the browser before upload (`src/lib/compress-image.ts`)
to 1568px on the long edge as JPEG. Claude downsamples anything larger anyway,
so sending a 12MB phone photo costs the reader upload time and buys nothing. If
re-encoding doesn't actually shrink the file, the original is kept. **PDFs are
passed through untouched** — re-encoding one through a canvas would destroy the
text layer that makes extraction reliable.

The size limit is 10 MB and is enforced in three places: in the browser before
compression, again after it (a resized photo is usually far under), and in the
route. `validateUpload` in `src/lib/letter-analysis.ts` is the single
implementation all three use, so the limit a reader is told about is the limit
actually applied.

### Extraction

`POST /api/letters/analyze` sends the image or PDF to `claude-opus-5-5` and
returns a validated object: sender, letter type, summary, urgency, deadline,
amount, reference number, action steps and risk flags.

It uses **structured outputs** (`output_config.format` via the SDK's
`zodOutputFormat`), not a forced tool call. That is not a style preference:
`tool_choice: {type: "tool"}` returns a 400 on Opus 5.5, so forcing a tool to
get JSON back is no longer available. One Zod schema in
`src/lib/letter-analysis.ts` serves as both the schema sent to the API and the
validator applied to the response.

A response that fails `safeParse` is **retried once**, then reported as an
error. A refusal is not retried — it would just be refused again.

### "Take another photo", instead of guessing

`readable` and `unreadable_reason` are the first two fields in the schema.
Field order steers generation order, so an unusable scan is identified before
the rest of the extraction is written, and the route can bail out before
inventing a deadline from a blurry photo.

When `readable` is false the route emits an `unreadable` event with a reason
written in the reader's language, and the UI shows that plus framing tips and a
button straight back to the camera. **No partial analysis is ever shown**: a
half-read letter presented as a result is worse than no result, because the
reader has no way to know which parts were guessed.

### Streaming

The route replies with Server-Sent Events rather than one JSON body:

| Event        | Carries                                                   |
| ------------ | --------------------------------------------------------- |
| `status`     | `reading` / `retrying`, so the page can draw immediately  |
| `summary`    | the summary, a few characters at a time                   |
| `result`     | the full validated analysis                               |
| `unreadable` | a reason, when the scan can't be read                     |
| `error`      | a code the UI maps to a translated message                |

Structured outputs arrive as a single JSON block, so there is normally nothing
to show until the whole object lands — which is exactly the pause that makes a
page feel slow. `src/lib/stream-summary.ts` reads the `summary` field out of
the partially-received JSON as it streams, which is why `summary` sits near the
front of the schema. It handles chunk boundaries landing mid-escape (`\n` split
across two chunks, a truncated `\uXXXX`) so a stray backslash is never shown
and streamed text is always a prefix of the final value, never something that
has to be retracted.

`EventSource` only speaks GET and we need to POST a file, so
`src/lib/sse-client.ts` frames the stream by hand.

### What is not built yet

Nothing is persisted. The result lives in React state, so a reload loses it,
and there is no `/letters/[id]` to share. The `letters`, `deadlines` and
`sources` tables are already in place for this — wiring the analysis into them
is the next step, and would turn the result into a real page with a URL.

## Grounding answers in official sources

Action steps are only as good as what backs them. This is a retrieval pipeline
over official German pages, so a step about a deadline can point at the page
that states it.

### The corpus

`content/official-sources.json` lists 23 pages across 10 letter types, from
`arbeitsagentur.de`, `gesetze-im-internet.de`, `mahngerichte.de`,
`deutsche-rentenversicherung.de`, `bundesfinanzministerium.de` and
`rundfunkbeitrag.de`.

**Every URL is verified, never recalled.** `npm run sources:verify` fetches each
one and checks it still resolves *and* still contains phrases we depend on. This
matters more here than in most projects: a plausible-looking but wrong
government URL, attached to someone's benefit deadline, is worse than no link.
A test also pins the corpus keys to the vocabulary Claude is allowed to classify
into, so the two cannot drift apart.

```bash
npm run sources:verify    # free, no secrets, run it any time
npm run sources:ingest    # fetch, chunk, embed, store (costs money)
npm run sources:probe     # see what retrieval returns, with scores
```

The corpus is ingested: **88 chunks across the 10 letter types**. Re-running
`sources:ingest` only re-embeds pages whose extracted text changed, so it is
safe to run repeatedly and resumable if it dies halfway.

### Embeddings need a provider

**Claude has no embeddings endpoint**, so retrieval needs a second provider.
`src/lib/embeddings.ts` uses Voyage (`voyage-3.5`, 1024 dimensions) because it
is what Anthropic recommends pairing with Claude and it is multilingual, which
a German corpus needs.

Set `VOYAGE_API_KEY` to turn retrieval on. Without it:

- `npm run sources:ingest` refuses to run and says why
- retrieval returns `reason: "no_provider"`, and the answer comes back honestly
  ungrounded rather than silently unsourced

**Rate limits teach themselves.** Voyage's free tier allows 3 requests per
minute, which the first ingest ran straight into. Rather than add a config flag
nobody sets correctly, `embed()` treats the first `429` as a signal: it adopts a
21-second floor between requests for the rest of the process and honours
`Retry-After`. Fast on a paid key, patient on a free one, no configuration.

Both sides of retrieval must use the same model — vectors from different models
are not comparable, and `source_chunks.embedding` is fixed at 1024 dimensions,
so switching provider means a migration and a full re-ingest.

### Storage

`source_chunks` holds the chunks with an HNSW index over cosine distance, and
`match_source_chunks(query_embedding, match_letter_type, match_count,
min_similarity)` does the search. `url`, `publisher` and `fetched_at` are
denormalised onto each chunk so a retrieval hit can be cited, with its age,
without a join.

Two details worth knowing:

- The function sets `search_path = public, extensions`, not `''`. The `<=>`
  operator cannot be schema-qualified inline, and swapping in
  `cosine_distance()` would stop the HNSW index being used for the `ORDER BY`.
- `min_similarity` is what lets the caller tell "nothing relevant" apart from
  "here is the least bad match" — which is the difference between saying so and
  bluffing. It is set to **0.45**, measured rather than guessed: on the real
  corpus, on-topic German queries score 0.53-0.66 against their own letter
  type, while an off-topic control ("how do I bake a chocolate cake?") tops out
  at 0.33. Re-run `npm run sources:probe` and re-check that gap if the corpus
  changes.

Chunking is paragraph-first (`src/lib/chunking.ts`) with overlap, because these
are legal texts where a sentence cut in half changes what it says. The sentence
splitter knows `§ 60 Abs. 1` and `z. B.` are not sentence ends.

### At request time

The analyze route runs two passes:

1. **Classify** — a small, cheap call returning `readable`, `letter_type_key`
   and a German `retrieval_query`. An unreadable scan is caught here, so a bad
   photo costs one small call instead of a full extraction.
2. **Analyse** — the retrieved passages are injected as `<source url=...>`
   blocks and Claude is told to cite them by exact URL in each step.

The route then **discards any citation it did not supply** and recomputes
`grounded` from what survives (`withVerifiedCitations`). A URL recalled from
memory renders identically to a retrieved one, so the reader would have no way
to tell that the official-looking link behind their deadline was invented. That
guard is tested.

### Saying so when there is nothing

Each action step shows its sources by host, or says "no official source for
this step". When nothing is grounded at all, the result carries a banner with
Claude's own sentence explaining the answer is not backed by official guidance.

Verified end to end, both ways.

**With the corpus live**, the Jobcenter letter was classified
`buergergeld_mitwirkung`, retrieved 4 chunks from 2 official pages, and came
back `grounded: true`. Three of five steps cite a real retrieved URL — the
"submit by the deadline" step cites § 66 SGB I, the consequences-of-
non-cooperation law the letter actually invokes. The other two steps ("ask for
more time", "query the unexplained €487.50") carry **no citation**, because no
official page covers them. That per-step honesty is the point: citations mark
what is actually supported rather than being sprayed evenly to look rigorous.

**With no embedding key**, the same letter returned `grounded: false`, a German
note telling the reader to check with the sender, and **zero citations
claimed**.

### Staleness

`.github/workflows/sources-monthly.yml` re-checks the pages on the 1st of each
month, re-embeds only those whose extracted text actually changed (compared by
SHA-256 in `sources.content_hash`), and opens an issue when a page drifts.

This is not hypothetical: one of these pages is already titled
"Grundsicherungsgeld" where it used to say "Bürgergeld". A corpus that rots
produces answers that look sourced and are wrong, which is worse than no
sources at all.

## Legal pages

Three documents at `/{locale}/impressum`, `/{locale}/datenschutz` and
`/{locale}/haftungsausschluss`, in German and English. **The German is the
authoritative version**; the English is a convenience translation.

They are linked from a footer in the layout rather than on one route, because
§ 5 DDG requires the imprint to be "leicht erkennbar, unmittelbar erreichbar
und ständig verfügbar" — reachable from whatever page the reader is on.

### You must fill in the operator details

`src/lib/legal/operator.ts` ships with placeholders, and **the imprint is not
valid until they are replaced**. Nothing about your identity can be generated:
an imprint with invented details is worse than a visibly unfinished one,
because nobody goes back to fix it.

Until the required fields are filled in:

- the page shows a warning naming exactly which fields are missing, and
- it serves `noindex, nofollow`, so an incomplete imprint is not indexed.

Both flip automatically once the details are real. A private individual needs
name, address and email; a GmbH or UG must also give its legal form, managing
directors, and register and registration number.

### What was checked rather than copied

- **The law changed.** The TMG was repealed on 14 May 2024 and replaced by the
  DDG. Most imprint templates still cite "§ 5 TMG", which is both wrong and a
  known Abmahnung risk. These cite **§ 5 DDG**, and §§ 7-10 DDG for liability.
  A test fails if the string "TMG" reappears.
- **The privacy policy describes what the code actually does**, not a generic
  template. Every processor named is one the app really calls, and a test
  fails if one is missing.
- **The embedding provider is disclosed.** It is easy to miss that retrieval
  sends a query *derived from your letter*, and your follow-up questions, to
  Voyage. The letter itself is not sent there, and the policy says exactly
  that.
- **Letters can contain Art. 9 data.** A benefits or health letter is special
  category data, so the policy relies on explicit consent under Art. 9(2)(a),
  given by uploading, withdrawable by deleting.
- **No cookie banner is claimed to be unnecessary by hand-waving.** The only
  cookies are the auth session, which is exempt under § 25(2)(2) TDDDG as
  strictly necessary for a service the reader expressly requested. There is no
  analytics.

### Still needs a lawyer

This is drafting, not legal advice, and two things in particular need
confirming before launch: that **Art. 28 data processing agreements** are in
place with each processor named, and which **transfer mechanism** actually
applies to each US recipient. The text asserts Art. 46 safeguards; whether that
is accurate for your contracts is a question only you can answer.

## SEO

Everything hangs off one canonical origin (`APP_ORIGIN`, falling back to
Vercel's production URL). Without a fixed value every preview deployment would
advertise itself as canonical and compete with production.

- **`hreflang` alternates on every page and every sitemap entry**, including
  `x-default`. This is the part of multilingual SEO most sites get wrong:
  without it `/en` and `/de` are read as duplicate pages competing with each
  other, rather than two versions of one page.
- **Canonical URLs** per locale, and `og:locale` plus `og:locale:alternate`.
- **`app/sitemap.ts`** lists only pages a signed-out reader can reach, each
  declaring its siblings.
- **`app/robots.ts`** disallows `/api/`, `/auth/` and every private path in
  every locale. A crawler following a magic link would burn it.
- **Private pages also carry `noindex, nofollow`** in their metadata. A
  `Disallow` rule stops crawling, not indexing: a URL linked from elsewhere can
  still appear in results without it.
- **JSON-LD** (`WebSite` + `WebApplication`) built from our own translations.
- **A generated Open Graph image** (`opengraph-image.tsx`), drawn as a letter
  on a desk and translated per locale, so a shared link looks like the product
  and cannot drift from the copy.
- **`theme-color`** paints mobile browser chrome the colour of the desk.

## Responsive

`tests/e2e/responsive.spec.ts` measures `scrollWidth` against `clientWidth` on
five pages at **320, 360, 390, 414, 768, 1024, 1280 and 1536** and names the
offending element when it fails.

Horizontal overflow is the defect that makes a page feel broken on a phone and
is invisible on a desktop, and this theme invites it: the sheets are rotated,
and German compounds are long. The feature cards only take their tilt from the
`sm` breakpoint up, because a rotated card at 320px pushes its own corner past
the viewport.

Tap targets on the phone are asserted at 44px or taller.

## The look

The app is a desk with paper on it. Two surfaces only — the desk (dark, matte)
and the sheet (warm, aged) — and everything else is ink on the sheet.

- **Type.** EB Garamond for the body, because that is what printed
  correspondence actually looked like; Courier Prime for anything that would
  have been typed or stamped (letterheads, reference numbers, urgency,
  deadlines); Caveat for the few marks a person would make by hand.
- **Colour.** Warm and slightly desaturated. Pure black on pure white reads as
  a screen, not as paper. Red is reserved for the stamp — urgency, deadlines
  and destructive actions — so it keeps its meaning.
- **Texture** is CSS gradients only: a warm bloom at the top of each sheet,
  foxing in the corners, a fine fibre grain, ruled lines behind the text. No
  image requests, nothing to lay out late.
- **Dark mode dims the paper rather than inverting it.** A letter is paper in
  any light, and an "inverted dark letter" stops reading as one.

### The explanation is a letter

`LetterResult` is a sheet: letterhead for the sender, typewriter for the
reference and amount, the summary set on ruled lines, the deadline stamped in
red as the loudest mark on the page, the actions as a numbered checklist, risks
written in the margin, and a handwritten signature at the foot.

The reader arrived holding a piece of paper they could not read. Handing the
answer back on a piece of paper keeps the two things visibly related.

### The mark

A sheet with its corner turned, an ink E, and the stamp rule. It is built from
geometry rather than set in a typeface, because a real serif E collapses to
mush at 16px, which is where a favicon actually lives. Edges land on or near
whole pixels at 16 and 32.

`src/app/icon.svg` is the favicon and carries its own
`prefers-color-scheme` rule, so the sheet dims against dark browser chrome
exactly as the app's paper does. `src/app/apple-icon.tsx` renders the same mark
as a PNG for iOS, drawn with boxes so it needs no font and cannot drift into a
near miss. `src/components/logo.tsx` puts it in the masthead.

**`/apple-icon` needed an explicit proxy exclusion.** The matcher skips
anything containing a dot, which covers `/icon.svg`, `/robots.txt` and
`/sitemap.xml` - but `/apple-icon` has no extension, so it was redirected to
`/en/apple-icon` and 404'd. Browsers fetch these without visiting a page, so
nothing in the UI would ever have shown it was broken. There are regression
tests for all four.

### Motion

All of it is CSS. No animation library, nothing to hydrate, every effect on the
compositor.

Paper has weight, so it settles rather than bounces: the easing decelerates
with no overshoot, and nothing springs. Sheets fade and settle into place with
a stagger, the stamp lands last and hardest, buttons press down like a stamp
onto paper, underlines draw left to right, and the streamed summary carries an
ink caret so a pause between chunks reads as someone still writing rather than
as a stall.

Two modern techniques do the work:

- **Scroll-driven animations** (`animation-timeline: view()`) reveal cards as
  you reach them, with no observer and no JavaScript. Behind `@supports`, and
  `animation-fill-mode: both` means anything already past the range is simply
  visible.
- **`@starting-style` with `transition-behavior: allow-discrete`** gives the
  dialog a real open *and close* transition, on an element that toggles
  `display`. That used to be impossible without JavaScript holding it in the
  DOM.

React View Transitions were considered and rejected: Next 16.4 exposes no
`viewTransition` flag and React 19.3 stable has no `unstable_ViewTransition`,
so it would mean moving the whole app onto React's experimental channel.

**Motion never costs legibility**, and `tests/e2e/motion.spec.ts` enforces it.
A scroll-driven reveal fails in one specific, nasty way: an element animating
from `opacity: 0` is stranded invisible if its timeline never advances. The
tests assert that everything ends up painted whether it is above the fold,
below it, or the reader asked for less motion, and that the rules are actually
wired rather than merely declared, so a typo in a class name is caught.

### The pen

The cursor is a dip pen, nib at the lower left, with the hotspot where the ink
would land. It inks red over anything actionable, so the affordance survives.

Two deliberate exceptions, because a theme should not cost usability:

- **Text fields keep the I-beam.** A pen hovering over a text field hides the
  insertion point, which is exactly when you need to see it.
- **Every rule has a real fallback** (`auto`, `pointer`, `text`). Safari has
  historically been unreliable with SVG cursors, and a page you cannot point at
  is worse than a page without a themed cursor.

Keyboard focus is still drawn, in stamp red — a pen is a pointing device, and
the theme must not swallow where you are.

### Verified by looking

The redesign was checked by rendering the real pages in a browser and reading
the screenshots, which caught three things no test would have: the upload page
lost its sheet entirely and sat as dark ink on a dark desk (a silent no-op in a
find-and-replace), the delete link was dark red on the dark desk, and the
dialog's Cancel button had kept its old rounded serif styling while its sibling
had not.

All copy, roles and accessible names were left untouched, so the existing 150
tests and 32 browser specs still mean what they did before.

## Accounts, archive and reminders

Nothing is saved until a reader asks for it. The upload flow works signed out;
the offer to keep a letter comes **after** the first result, when they can see
what they would be saving.

### Magic-link sign-in

> **Custom SMTP is required before anyone but you can sign in.**
>
> Supabase's built-in mailer allows **2 emails per hour** and **delivers only
> to members of your Supabase organisation**. Any other address silently never
> receives the link. Supabase documents it as best-effort and not for
> production.
>
> Symptom: "We can only send a few sign in emails an hour…" on the save and
> sign-in forms, and `email rate limit exceeded` in the server log.
>
> Fix: Supabase dashboard → Authentication → SMTP Settings, pointed at a real
> provider. Resend works and is the same account the deadline reminders need,
> so one setup covers both: host `smtp.resend.com`, port 465, username
> `resend`, password your API key. Then raise the limit under Authentication →
> Rate Limits, which defaults to 30/hour on custom SMTP.

`POST /api/auth/magic-link` emails a link; `/auth/confirm` exchanges the token
and sets the session. There is no password, so there is no password to leak.

Two things worth knowing:

- **The reply is identical whether or not the address has an account.** Saying
  "no such user" would turn this into a way to find out who is registered.
- **`/auth/confirm` sits outside the `[locale]` segment**, and `/auth` is
  excluded from the proxy matcher. The link is built by Supabase and lives in
  an email, so it must not depend on a locale prefix. Without that exclusion,
  `localePrefix: "always"` redirects `/auth/confirm` to `/en/auth/confirm` —
  which does not exist — and **every sign-in link 404s**. There is an E2E
  regression test for it.
- **The callback accepts both link shapes.** `@supabase/ssr` uses PKCE by
  default, so links arrive as `?code=...` to exchange with
  `exchangeCodeForSession`. Dashboard-generated links and some email template
  configurations instead send `?token_hash=...&type=...` for `verifyOtp`. The
  route handles either, because which one you get depends on configuration you
  may not control.

Sessions are refreshed in `src/proxy.ts`, which also does the i18n routing. The
refreshed cookies are copied onto the response next-intl produced — that
response may be a redirect, and a redirect that dropped the new cookies would
sign the reader out on their next click.

The analysis survives the trip to the email client in `localStorage`
(`src/lib/pending-letter.ts`), and `ClaimPendingLetter` writes it to the
archive on return. **Limitation:** open the link on a different device and the
letter isn't there — they have to upload it again.

### Archive

`/{locale}/letters` groups by sender, biggest group first, unknown senders
last. Search is a plain GET form, so a search survives a reload and can be
shared.

Search runs on a generated `tsvector` over sender, title, reference and the
letter's own text, with the `german` config — the default would not stem German.
The letter text is in there deliberately: a reader searches for a phrase they
remember reading, not for metadata.

### Follow-up chat

`POST /api/letters/[id]/chat` answers from the stored letter text plus official
passages retrieved **for the question asked** — not the original classification
query, because "what happens if I miss the date" needs different passages than
the first pass did. Citations are filtered against what was actually supplied,
the same guard as the analysis. An unanswerable question gets told so.

### Reply drafts, and what we refuse

`src/lib/reply-guardrails.ts`. **No guardrails existed in the repo, so these
are defined there and are meant to be reviewed.**

Drafted: `submit_documents`, `request_extension`, `request_clarification`,
`confirm_receipt`, `report_change`.

Refused: objections and appeals, disputing facts or amounts, admitting or
denying liability, anything touching court proceedings, negotiating what is
owed.

The line is **neutral administrative correspondence, not legal acts**, and the
reason is the asymmetry of harm. A clumsy covering note for some payslips
wastes a stamp. A clumsy Widerspruch can forfeit a right on a statutory
deadline, and it reads as authoritative precisely because software produced it.
The reader who most needs this help is least placed to judge whether the draft
was any good. Refusing, and naming an advice service, is the better answer.

The allow-list is enforced **before** any model call, so a client asking for
`widerspruch` is turned away without spending anything; the prompt is a second
line of defence for a request dressed up as an allowed type.

Drafts are shown in two columns: the reply in the letter's own language (what
gets sent) beside a translation in the reader's language (so they can check
what they are about to send). Anything that needs filling in is left as a
`[placeholder]`, so it is obviously unfinished rather than silently wrong.

### Deadline reminders

**There is no button.** `.github/workflows/reminders.yml` calls
`/api/cron/deadline-reminders` every hour, and that one schedule does two jobs.

It used to be a Vercel cron, which could not stay. Vercel's Hobby plan allows
one run per day and only somewhere inside the hour named, so a deadline that
became eligible just after the daily run waited most of a day — and an hourly
schedule is rejected at deploy time. The second job is keeping the database
awake: a free Supabase project is paused after about a week of low activity,
and only a query against the database counts, not a ping to Auth or Storage.
Every authorised run reads the `deadlines` table before deciding whether
anything is due, so hourly runs are also 24 reads a day.

Sending is confined to 06:00–19:00 UTC by `isWithinSendWindow`. A deadline
becomes eligible the moment the UTC date rolls over, so without that the email
would arrive at one or two in the morning in Berlin. Outside those hours the
reminder is counted as `deferred` and **nothing is recorded**, so the next run
inside them sends it. The database read still happens overnight, which is the
part that matters for pausing.

Needs `CRON_SECRET` in two places: Vercel's environment variables (the route
reads it) and the repository's Actions secrets (the workflow sends it). Without
the repository secret the workflow warns and does nothing, so reminders stop
*and* the project starts drifting towards being paused.

On a public repository GitHub disables scheduled workflows after 60 days with
no commits. It emails first, and one commit or one manual run re-enables them.

To exercise it on demand:

```bash
npm run reminders:run            # against localhost
npm run reminders:run -- --prod  # against APP_ORIGIN
```

**Lead times are thresholds, not exact dates.** The job looks at every open
deadline from today to seven days out, works out how many days are actually
left, and places it in the 2-day bucket if it is two days or closer, otherwise
the 7-day bucket. Each bucket fires once per deadline.

That matters: matching `due_on` exactly to today+7 meant a reminder was lost
for good if the job missed a day, and a letter saved *inside* the window never
got one at all — which is exactly the letter whose deadline is most urgent. The
email states the real number of days left, not the bucket.

- The caller signs its request with `CRON_SECRET`. Without that variable the
  endpoint refuses to run at all, rather than letting anyone trigger a mailout.
- Every send is recorded in `deadline_reminders`, unique on
  `(deadline_id, days_before)`. That constraint is the only thing stopping a
  re-run from emailing the same person twice.
- The record is written **after** a confirmed send. With no mailer configured
  the job reports what it *would* have sent and records nothing, so configuring
  Resend later doesn't skip reminders that were never actually delivered.

Needs `RESEND_API_KEY` and `REMINDER_FROM`. Supabase's built-in mailer only
sends auth emails.

**Check `usingTestSender` in the job's output.** While `REMINDER_FROM` is
`onboarding@resend.dev`, Resend delivers only to the address on your own Resend
account and rejects every other recipient. From the outside that is
indistinguishable from "no reminders were due", so the job reports it
explicitly. Verify a domain in Resend and point `REMINDER_FROM` at it before
anyone but you relies on a reminder.

### Deleting things for real

`DELETE /api/letters/[id]` and `DELETE /api/account`. No soft-delete flag, no
retention copy — the rows are gone.

Both go through `src/components/confirm-dialog.tsx`, built on the native
`<dialog>` element. `showModal()` already provides focus trapping, Esc to
dismiss, inertness of the page behind and top-layer stacking; hand-rolling
those is where accessible modals usually go wrong.

The safety details are deliberate and tested:

- **Cancel takes focus on open**, and is first in the DOM, so Enter cannot
  delete anything and a screen reader reaches the safe choice first.
- **Both buttons disable while the request is in flight**, and Esc and backdrop
  clicks are ignored, so a half-finished delete can't be fired twice or
  abandoned mid-flight.
- **Errors appear inside the dialog** rather than closing it, so the reader is
  never left wondering whether it worked.
- **The panel mounts only while open**, so a previously typed confirmation word
  can never carry over to the next time.
- **Type-to-confirm is only on account deletion**, not on a single letter. One
  letter is a click; every letter you have saved is typed. The word is matched
  case-insensitively and trimmed — it is a speed bump, not a spelling test.

Deleting the auth user cascades through `public.users` to letters, deadlines,
chat messages, source links and pending reminders; every foreign key in that
chain is `ON DELETE CASCADE`. Account deletion asks the reader to type the
confirmation word, because it takes every letter they have saved with it.

### Verified against a real database

`npm run verify:accounts` creates two throwaway users, exercises all of the
above and deletes everything it made. **29 checks pass**, including that a
second user cannot read, delete or post to the first user's letter, and that
deleting a letter takes its deadline, messages and reminders with it.

The delete dialog is covered twice over: component tests for the logic, and a
real-browser spec that asserts `:modal` matches (proving `showModal()` rather
than a non-blocking `show()`) and then actually deletes an account through the
UI and confirms the archive becomes unreachable. That spec mints its own
session via the service role, so it skips where that secret is absent.

That script earned its keep immediately: it found that **every chat message
insert would have failed**. PostgREST normalises the column list across a bulk
insert, so the question row — which omitted `citations` while the answer row
supplied it — was sent as an explicit `NULL` and rejected by the `NOT NULL`.
No mocked test would have caught it. There is now a regression test for it in
the database suite.

## Testing

| Command                    | What it runs                                       |
| -------------------------- | -------------------------------------------------- |
| `npm test`                 | Vitest: unit + integration                         |
| `npm run test:unit`        | Unit and component tests only (fast, no services)  |
| `npm run test:integration` | Route and database tests                           |
| `npm run test:e2e`         | Playwright in a real browser                       |
| `npm run typecheck`        | `next typegen` then `tsc --noEmit`                 |

Three layers, each testing what the one below it can't:

- **Unit** (`tests/unit/`, happy-dom) — locale config invariants, message
  catalogue parity, and the locale switcher component.
- **Integration** (`tests/integration/`, node) — the `/api/explain` route
  against recorded Claude responses, and the database schema and RLS policies
  against a real Postgres.
- **End-to-end** (`tests/e2e/`, Chromium) — locale negotiation, switching,
  per-locale number and date formatting, and the translated 404, in a browser.

The catalogue parity test is worth knowing about: it fails the build if a
locale is missing a key, has a key English doesn't, has a blank message, or
**renames an ICU argument**. The last one is the nasty case — a translator
turning `{count}` into `{anzahl}` makes next-intl throw at render time, in that
one language only.

`typecheck` runs `next typegen` first, and needs to. `src/app/[locale]/layout.tsx`
is typed with `LayoutProps<"/[locale]">`, a **generated** global that Next
writes into `.next/types/` — so a bare `tsc --noEmit` fails with
`TS2304: Cannot find name 'LayoutProps'` on any checkout that hasn't been built
yet. That passes locally off a stale `.next/` and then fails in CI. `next
typegen` generates those types without a full build, which keeps the route-type
safety and makes the script work on a fresh clone.

Two pinned-for-a-reason choices:

- **Vitest is held at 4.x.** Vitest 5's optional `@vitest/browser-playwright`
  peer makes npm 10.8.2 crash during peer resolution (`Cannot read properties
  of null (reading 'edgesOut')`), so `npm install` fails outright. Revisit when
  this repo's npm is newer.
- **happy-dom, not jsdom.** jsdom 30 pulls an `undici` that calls a zstd API
  absent from Node 20, and every DOM test dies on import.

### Throwaway test database

The integration tests run against a local Supabase, **which needs Docker**.

```bash
npm run db:start      # boots the local stack
npm test              # resets the database, then runs
npm run db:stop
```

The schema is rebuilt from `supabase/migrations` before every run, so each run
starts from the same state and nothing leaks between them. Without Docker the
database tests **skip** with a note rather than fail, so the rest of the suite
still runs — that is why a local `npm test` can show tests skipped.

Every reset passes `--local` explicitly. This repo is linked to the production
Supabase project and `supabase db reset --linked` would wipe it, so the flag is
a safety belt, not decoration.

**Node 22 is a hard requirement for these tests.** `supabase-js` builds a
RealtimeClient the moment you call `createClient`, and that looks for a global
`WebSocket` — which Node only exposes from v22. On Node 20 every database test
dies with "Node.js detected but native WebSocket not found" before it reaches
an assertion. Node 20 also went end-of-life in April 2026, so the floor is 22
regardless.

A missing prerequisite — no Docker, or too old a Node — makes these tests
**skip locally** but **fail in CI**. That asymmetry is deliberate: a developer
without Docker should still be able to run the rest of the suite, but a green
CI run that quietly skipped every database test reports confidence nobody
earned. The failure names exactly what is missing.

### Recorded Claude responses

`tests/fixtures/claude/*.json` holds real API responses for the example letters
in `tests/fixtures/letters.json`. Tests replay them, so the suite is free,
deterministic, and needs no API key — CI deliberately runs without one.

Re-record after changing the prompt, the model or the request:

```bash
npm run fixtures:record                          # all letters
npm run fixtures:record -- --only de-payment-demand
```

It prints what the run cost (about $0.06 for all three). The recorder and the
route both build their request through `src/lib/explain-request.ts`, so a
fixture always reflects what the app actually sends — otherwise fixtures drift
into passing tests for a request nobody makes.

The fixtures contain `thinking` blocks as well as `text`, which is what makes
them useful: there is a test asserting the route never leaks thinking content
into the explanation it returns.

## Continuous integration

Two workflows in `.github/workflows/`:

- **`test.yml`** — on every pull request and on pushes to `main`. Job
  *checks* runs lint, typecheck, unit tests and a production build; job
  *integration* boots Supabase on the runner (Ubuntu runners have Docker) and
  runs the route and database tests. No `ANTHROPIC_API_KEY` is configured, by
  design: pull requests must never spend money or depend on a secret.
- **`e2e.yml`** — on `deployment_status`. Vercel reports each deployment to
  GitHub, and this runs Playwright against that preview URL, so the browser
  tests exercise the real preview build instead of a second build of our own.

### Blocking a merge on failing tests

The workflow files alone don't block anything — GitHub needs the checks marked
required. Not yet configured. With the `gh` CLI:

```bash
gh api -X PUT repos/PenielShell/explain/branches/main/protection \
  -H "Accept: application/vnd.github+json" \
  -F "required_status_checks[strict]=true" \
  -F "required_status_checks[contexts][]=Lint, types and unit tests" \
  -F "required_status_checks[contexts][]=Integration tests" \
  -F "required_pull_request_reviews[required_approving_review_count]=0" \
  -F "enforce_admins=false" \
  -F "restrictions=null"
```

Or in the GitHub UI: Settings → Branches → add a rule for `main`, tick
"Require status checks to pass before merging", and select those checks. They
only appear in that list after the workflow has run at least once, so push a
pull request first.

The check names are the job `name:` values, which is what GitHub displays:

| Check                           | Workflow    |
| ------------------------------- | ----------- |
| `Lint, types and unit tests`    | `test.yml`  |
| `Integration tests`             | `test.yml`  |
| `Playwright against the preview` | `e2e.yml`  |

Don't make the Playwright check required until preview deployments actually
report to GitHub — a required check that never reports blocks every merge
permanently.

### Before CI works

Two things are still needed, both outside the repo:

1. **Push the branch.** `main` on GitHub is still at the scaffold commit, so no
   workflow has ever run.
2. **Connect Vercel's Git integration** (`vercel git connect`). Until then
   GitHub receives no `deployment_status` events and `e2e.yml` never fires.
   Preview deployments also need `ANTHROPIC_API_KEY`, which is already set for
   the Preview environment.

If deployment protection is ever re-enabled, previews stop being publicly
reachable and Playwright will get the Vercel SSO redirect instead of the app.
The project already holds an automation bypass secret; pass it as the
`x-vercel-protection-bypass` header from `playwright.config.ts` at that point.

## Deploying

Live on Vercel as the project `explain` under the `eunice-modupes-projects`
scope.

**`.vercelignore` excludes `.env`, and that matters.** `vercel deploy` does not
exclude dotenv files on its own, and Next.js loads `.env` at runtime — so
without it every local secret ships inside the deployment, readable by anyone
who can view the deployment source and impossible to rotate from the dashboard.
Every secret now lives in Vercel's encrypted environment store instead. If a
server feature works locally but 503s in production, the variable is missing
from Vercel rather than from `.env`.

Zero config — the proxy, per-locale static pages and image optimisation
are all detected automatically.

```bash
vercel deploy --prod
```

Live, publicly reachable, at
https://explain-5jv97hufy-eunice-modupes-projects.vercel.app

SSO deployment protection was turned off (`vercel project protection disable
--sso`) so the URL is shareable. Git fork protection is still on. To put the
site back behind Vercel SSO:

```bash
vercel project protection enable --sso
```

The repo is not connected to Vercel's Git integration yet — `vercel link` tried
`PenielShell/explain` and could not reach it. Connecting it with `vercel git
connect` gives preview deployments per pull request, which is usually what you
want beyond day one.

## Known advisories

`npm audit` reports 5 high-severity advisories, all for `braces`/`micromatch`
reached only through `eslint-config-next`. They affect lint-time globbing, never
the deployed app, and `npm audit fix --force` "fixes" them by downgrading to
`eslint-config-next@14`. Left as-is deliberately.
