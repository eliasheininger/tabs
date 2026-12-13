# Tabs

Tab-to-accept autocomplete for writing, like old Cursor but for prose. You write, a short grey suggestion appears after the cursor, and Tab accepts it. Behind it sits a context layer: a plain-markdown writer profile that learns your voice, names and spellings from everything you write and keep.

This repo is a single-user web app you host yourself, with your own OpenRouter key and Supabase project.

## What it does

- **Inline suggestions**, a few words at a time, in about half a second. ↑/↓ cycles through alternatives, Tab accepts, Esc dismisses. On phones, tap the grey text or use the on-screen keys.
- **A writer profile** (Context) that a background model rewrites from your recent writing and from which suggestions you accepted or skipped. Every suggestion uses it. You can read and edit it like a document.
- **A minimal markdown editor** (live preview: styles show, marks hide until the cursor is on them). Entries autosave.

## Run it yourself

You need Node 20+, [pnpm](https://pnpm.io), an [OpenRouter](https://openrouter.ai) account and a free [Supabase](https://supabase.com) project. Your copy is entirely your own: your keys, your database, your writing.

1. **Get the code**

   ```bash
   git clone https://github.com/eliasheininger/tabs.git
   cd tabs
   pnpm install
   ```

2. **Create the database.** In your Supabase project, open the SQL editor and run [`supabase/schema.sql`](supabase/schema.sql). It creates two tables, `entries` and `writer_profile`, with row level security on (the app only talks to them from the server).

3. **Get an OpenRouter key** at [openrouter.ai/keys](https://openrouter.ai/keys) and add a few dollars of credit. Tip: give the key a credit limit with a daily reset, so a bug or a busy day can never cost more than you planned.

4. **Add your keys**

   ```bash
   cp .env.example .env.local
   ```

   Then fill in `.env.local`:

   | Variable | Where to find it |
   | --- | --- |
   | `OPENROUTER_API_KEY` | openrouter.ai/keys |
   | `SUPABASE_URL` | Supabase → Project Settings → Data API → Project URL |
   | `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API Keys → Secret key (`sb_secret_…`) |

   Everything else in `.env.example` is optional (see below).

5. **Start writing**

   ```bash
   pnpm dev
   ```

   Open http://localhost:3000/write.

### Deploy

Import the repo on [Vercel](https://vercel.com/new) and add the same environment variables. There are no accounts: anyone who can open your copy can read and write in it, so keep the URL to yourself or put it behind protection (for example Vercel's Deployment Protection).

### Optional settings

| Variable | What it does |
| --- | --- |
| `OPENROUTER_MODEL` | Suggestion model. Default `qwen/qwen3.8-27b`: fast and plain-spoken. `openai/gpt-oss-120b` (with effort `low`, providers `cerebras,groq`) was the previous default. |
| `OPENROUTER_PROVIDERS` | Preferred providers in order. Default `cerebras` (fast inference). |
| `OPENROUTER_JSON` | `1` asks for JSON mode. Off by default: on Cerebras it's much slower. |
| `OPENROUTER_REASONING_EFFORT` | `none` turns thinking off, `low`/`medium`/`high` turn it on. Default: off for the default model; a model you set yourself keeps its own default unless you set this too. |
| `OPENROUTER_PROFILE_MODEL` | Model that rewrites the profile in the background. Default `anthropic/claude-sonnet-5.5`. |
| `SUGGEST_WORDS` | Suggestion length in words, min-max. Default `4-7`. |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN`, `NEXT_PUBLIC_POSTHOG_HOST` | Basic [PostHog](https://posthog.com) product analytics. Off when unset. Never records sessions or the writing itself. |

### Costs and limits

Suggestions are tiny requests to a cheap, fast model; the profile rewrite uses a bigger one every few hundred typed characters. Every API route is rate-limited per IP in memory (`src/lib/ratelimit.ts`) and entries are size-capped. If you put your copy online, the OpenRouter key's credit limit is your real spending cap.

## How it's built

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, pnpm. The editor is [CodeMirror 6](https://codemirror.net) with a small markdown live-preview layer (`src/components/markdown.ts`). Models are called through [OpenRouter](https://openrouter.ai) with plain `fetch` (`src/lib/openrouter.ts`); data lives in [Supabase](https://supabase.com) and is only accessed server-side. Start reading at `src/lib/suggest.ts` (the prompt and the cleanup of suggestions) and `src/lib/profile.ts` (the writer profile).

### Measuring suggestions

`pnpm eval` checks the suggestions against your own writing. It cuts your entries at a few hundred random spots, asks the real suggestion engine what comes next and compares that with what you actually wrote. It reports how often the top suggestion was exactly right, how often any of the five was, the latency, and examples of hits and misses. The cases are saved once, so you can change the prompt or model (`OPENROUTER_MODEL=… pnpm eval --label name`) and compare runs in `data/eval/history.tsv`. Everything it writes stays in `data/`, which is gitignored because it contains your writing. A run costs a few cents of OpenRouter credit. `pnpm check:prompt` (free, no keys needed) checks that the suggestion prompt hasn't changed by accident.

### Libraries and credits

- [shadcn/ui](https://ui.shadcn.com): Kbd, Skeleton
- [coss ui](https://coss.com/ui): the entries menu, built on [Base UI](https://base-ui.com)
- [Skiper UI](https://skiper-ui.com): the theme toggle and its circular transition (skiper4, skiper26) and the progressive scroll blur (skiper41), free versions, used with attribution
- [Framer Motion](https://motion.dev) for the landing page animations, [Lucide](https://lucide.dev) icons, [next-themes](https://github.com/pacocoursey/next-themes) for dark mode
- [Geist](https://vercel.com/font) by Vercel (via `next/font`)
- The Baroque ceiling painting on the landing page is a photo from [Unsplash](https://unsplash.com)

## Hosted version

Don't want to run it yourself? A hosted version with accounts lives at [tabs-write.vercel.app](https://tabs-write.vercel.app).

## License

[AGPL-3.0](LICENSE). You're free to use, study, change and share it. If you run a modified version as a service for others, you have to publish your changes under the same license.
