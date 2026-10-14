# Explain

A Next.js 16 app (App Router) in TypeScript, styled with Tailwind CSS v4, with UI
translations wired in from the first commit via [`next-intl`](https://next-intl.dev).

## Getting started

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

## Deploying

Live on Vercel as the project `explain` under the `eunice-modupes-projects`
scope. Zero config — the proxy, per-locale static pages and image optimisation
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
