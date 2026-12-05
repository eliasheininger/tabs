@AGENTS.md

# Ghostwriter

5-hour hackathon project. Old-Cursor-style inline autocomplete for prose: the user writes, grey ghost text appears after the cursor, Tab accepts.

## Pieces
- **Writing surface** (`/write`, `/write/[id]`): super minimal markdown editor (CodeMirror 6 in Obsidian-style live preview, shared with Context in `src/components/markdown.ts`: headings, bold, italics, code and links show their style and their marks hide unless the cursor is on them; text is stored as raw markdown) with one inline ghost-text suggestion (a CodeMirror widget; the box height locks while it shows so the page doesn't bob) at a time (↑/↓ is an endless wheel: it wraps and loads more in the background; Tab accept, Esc dismiss). Subtle, smooth motion (ease-in-out): a suggestion fades in place on arrival (like Tab's fade) and fades in sliding from below (↓) or above (↑) on each switch, accepted text fades from grey to black, and a new line glides the centered block instead of jumping (keyframes in `globals.css`, respects reduced motion). Entries autosave to Supabase (`entries` table, `src/lib/supabase.ts`, `/api/entries`). `/entries` lists them (title plus a muted two-line preview, both stripped of markdown by `src/lib/plain.ts`; a ⋯ menu on hover, a coss ui Menu in `src/components/ui/menu.tsx`, holds Open, Copy, Delete).
- **Context layer**: a CLAUDE.md-style writer profile stored as one markdown row in Supabase (`writer_profile` table), rewritten by a background model call (`src/lib/profile.ts`, `POST /api/profile`) from recent writing plus accepted/dismissed suggestions. The editor syncs after 10s idle once ~250 chars changed, and on tab hide. Every suggestion request reads it and puts it in the system prompt. `/context` (nav "Context"; `/profile` redirects there) shows it as editable live-preview markdown (autosaves via `PUT /api/profile`); clearing all the text deletes it.
- **Landing page** (`/`): placeholder for now.

## Stack
Next.js 16 (App Router, `src/`), React 19, Tailwind v4, TypeScript, pnpm. LLM calls go through OpenRouter (plain fetch, `src/lib/openrouter.ts`). Suggestions use `openai/gpt-oss-120b` on Cerebras/Groq for ~0.5s latency; the profile uses Sonnet in the background. Supabase is accessed server-side only with the secret key. Keys in `.env.local`.

## Guidelines
- Hackathon speed: ship the simplest thing that works, avoid premature abstraction.
- Keep the UI minimal; theme tokens live in `src/app/globals.css` (`background`, `foreground`, `muted`), light in `:root` and dark under `.dark`. The theme follows the system until toggled: next-themes (`src/components/ThemeProvider.tsx`) plus a sun/moon button fixed bottom right (`src/components/ThemeToggle.tsx`: Skiper UI skiper4's icon, skiper26's circle View Transition growing from that corner), also on `⌥ T`.
- One text size everywhere (`text-lg`), except markdown headings in the editors (h1–h3 scale up, `.cm-md-h*` in `globals.css`); hierarchy only via weight (regular/medium) and color (foreground/muted). Pages share `PAGE`/`TEXT` from `src/components/layout.ts`.
- Navigation and status are keys, not words: the nav sits center left at the writing text size as plain links, with hidden `⌥ W/E/C` shortcuts (`src/components/Nav.tsx`; hidden below `lg` so it never covers the text); page content is vertically centered so its middle lines up with "Entries" (`PAGE` in `layout.ts`), and a Skiper UI progressive blur (`src/components/ui/skiper-ui/skiper41.tsx`, added via `components.json`'s `@skiper-ui` registry) fades text out under the top and bottom 200px, only while the page can scroll (`src/components/ScrollFades.tsx`; `/entries` drops its 200px padding when the list fits so it doesn't scroll), and saving is silent: nothing shows unless a save fails, then a `⌘ S` Kbd appears (Kbds and icon buttons: no border, light grey fill) (⌘ S always saves now and retries).
- Latency is a feature: keep the suggestion path fast (small prompt, fast model/provider).
