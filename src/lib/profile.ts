// Writer profile: a CLAUDE.md-style markdown file about the user, rewritten by the
// model as they write. Stored as one row in Supabase (writer_profile, see PROFILE_TABLE) so it works
// on Vercel too; edit it by hand on /context.

import { chat } from "./openrouter";
import { db, PROFILE_TABLE as TABLE } from "./supabase";

const ROW = 1; // single-user app: one profile
const PROFILE_MODEL = process.env.OPENROUTER_PROFILE_MODEL || "anthropic/claude-sonnet-5.5";

const SYSTEM_PROMPT = `You maintain profile.md: a compact memory file about one writer, used to personalize the autocomplete in their writing app (like a CLAUDE.md, but about a person).

You get the current profile and new evidence: recent writing, plus autocomplete suggestions the writer accepted or dismissed. Return the full updated profile.

Use exactly these sections:

# Writer profile

## About the writer
## Voice and style
## Recurring topics
## People
## Projects and work
## Phrasing and vocabulary
## Spellings
## Suggestion preferences

Rules:
- Terse bullet points. Under 400 words in total.
- Only record what the evidence supports. No guesses, no flattery, no generic advice.
- Merge, don't append: keep what is still true, sharpen it with new evidence, drop what new evidence contradicts.
- Concrete beats abstract: real names, projects, places, recurring phrases, language(s), typical sentence length, tone, punctuation habits.
- "About the writer": the writer's own name, role, location and languages. Their name usually shows up in sign-offs ("Thanks, Elias", "Best, Elias") or introductions ("I'm Elias"). Record exactly what is written; never add a surname that wasn't written.
- "Spellings": a dictionary of names, brands, products and terms exactly as the writer spells and capitalizes them (e.g. "Ghostwriter", "Wispr Flow", "Jonas"). One per line, ready to copy.
- "Phrasing and vocabulary": only short phrases the writer typed themselves, quoted. Accepted suggestions end up in the recent writing too; any text that matches an accepted suggestion was written by the autocomplete, not the writer, so never quote it here or anywhere else.
- "Suggestion preferences" comes from accepted vs dismissed suggestions only. Describe the pattern in your own words (e.g. "prefers short, casual continuations", "accepts plain product descriptions"); never quote a suggestion. Leave it empty if there is no signal.
- If the current profile quotes accepted suggestions, replace those quotes with a description.
- Leave a section empty rather than inventing content.
- Output only the markdown file, starting with "# Writer profile".`;

export async function readProfile(): Promise<string> {
  const { data, error } = await db().from(TABLE).select("markdown").eq("id", ROW).maybeSingle();
  if (error) throw new Error(`Couldn't read the writer profile: ${error.message}`);
  const markdown = data?.markdown ?? "";
  cache = { markdown, at: Date.now() };
  return markdown;
}

// Suggestions read the profile on every keystroke pause; the database round trip
// (~80ms) is a big slice of a ~0.6s suggestion. Keep a copy for a short while:
// writes here update it at once, and other server instances catch up within the TTL.
const CACHE_MS = 30_000;
let cache: { markdown: string; at: number } | null = null;

export async function readProfileCached(): Promise<string> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.markdown;
  return readProfile();
}

export async function writeProfile(markdown: string): Promise<void> {
  const { error } = await db()
    .from(TABLE)
    .upsert({ id: ROW, markdown, updated_at: new Date().toISOString() });
  if (error) throw new Error(`Couldn't save the writer profile: ${error.message}`);
  cache = { markdown, at: Date.now() };
}

export async function resetProfile(): Promise<void> {
  const { error } = await db().from(TABLE).delete().eq("id", ROW);
  if (error) throw new Error(`Couldn't delete the writer profile: ${error.message}`);
  cache = { markdown: "", at: Date.now() };
}

export type ProfileUpdate = {
  text: string;
  accepted: string[];
  dismissed: string[];
};

// Serialize updates so two concurrent requests never overwrite each other.
let queue: Promise<unknown> = Promise.resolve();

export function updateProfile(update: ProfileUpdate): Promise<string> {
  const run = queue.then(() => rewrite(update));
  queue = run.catch(() => {});
  return run;
}

async function rewrite({ text, accepted, dismissed }: ProfileUpdate): Promise<string> {
  const current = await readProfile();
  const list = (items: string[]) => items.map((s) => `- ${s.trim()}`).join("\n");

  const user = [
    `<current_profile>\n${current.trim() || "(empty: new writer)"}\n</current_profile>`,
    `<recent_writing>\n${text.slice(-12000)}\n</recent_writing>`,
    accepted.length ? `<accepted_suggestions>\n${list(accepted)}\n</accepted_suggestions>` : "",
    dismissed.length ? `<dismissed_suggestions>\n${list(dismissed)}\n</dismissed_suggestions>` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const content = await chat({
    model: PROFILE_MODEL,
    maxTokens: 8000,
    reasoningEffort: "medium",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: user },
    ],
  });

  const markdown = content
    .trim()
    .replace(/^```(?:markdown|md)?\n/, "")
    .replace(/\n```$/, "")
    .trim();
  if (!markdown.startsWith("# Writer profile")) {
    throw new Error(`Profile update returned unexpected output: ${markdown.slice(0, 120)}`);
  }

  await writeProfile(`${markdown}\n`);
  return markdown;
}
