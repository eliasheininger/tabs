@AGENTS.md

# Ghostwriter

5-hour hackathon project. Old-Cursor-style inline autocomplete for prose: the user writes, grey ghost text appears after the cursor, Tab accepts.

## Pieces
- **Writing surface** (`/write`, `/write/[id]`): super minimal editor with one inline ghost-text suggestion at a time (↑/↓ is an endless wheel: it wraps and loads more in the background; Tab accept, Esc dismiss). Entries autosave to Supabase (`entries` table, `src/lib/supabase.ts`, `/api/entries`). `/entries` lists them (title plus a muted two-line preview; a ⋯ menu on hover, a coss ui Menu in `src/components/ui/menu.tsx`, holds Open, Copy, Delete).
- **Context layer**: a CLAUDE.md-style writer profile stored as one markdown row in Supabase (`writer_profile` table), rewritten by a background model call (`src/lib/profile.ts`, `POST /api/profile`) from recent writing plus accepted/dismissed suggestions. The editor syncs after 10s idle once ~250 chars changed, and on tab hide. Every suggestion request reads it and puts it in the system prompt. `/profile` shows it as raw, editable markdown (autosaves via `PUT /api/profile`); clearing all the text deletes it.
- **Landing page** (`/`): placeholder for now.

## Stack
Next.js 16 (App Router, `src/`), React 19, Tailwind v4, TypeScript, pnpm. LLM calls go through OpenRouter (plain fetch, `src/lib/openrouter.ts`). Suggestions use `openai/gpt-oss-120b` on Cerebras/Groq for ~0.5s latency; the profile uses Sonnet in the background. Supabase is accessed server-side only with the secret key. Keys in `.env.local`.

## Guidelines
- Hackathon speed: ship the simplest thing that works, avoid premature abstraction.
- Keep the UI minimal; theme tokens live in `src/app/globals.css` (`background`, `foreground`, `muted`).
- One text size everywhere (`text-lg`); hierarchy only via weight (regular/medium) and color (foreground/muted). Pages share `PAGE`/`TEXT` from `src/components/layout.ts`.
- Navigation and status are keys, not words: the nav sits center left at the writing text size as plain links, with hidden `⌥ W/E/P` shortcuts (`src/components/Nav.tsx`; hidden below `lg` so it never covers the text); page content is vertically centered so its middle lines up with "Entries" (`PAGE` in `layout.ts`), and a Skiper UI progressive blur (`src/components/ui/skiper-ui/skiper41.tsx`, added via `components.json`'s `@skiper-ui` registry) fades text out under the top and bottom 200px, and saving is silent: nothing shows unless a save fails, then a `⌘ S` Kbd appears (Kbds and icon buttons: no border, light grey fill) (⌘ S always saves now and retries).
- Latency is a feature: keep the suggestion path fast (small prompt, fast model/provider).
