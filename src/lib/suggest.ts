// Suggestion engine: builds the prompt and calls OpenRouter.
// Tweak MODEL / SYSTEM_PROMPT here (or via env) while experimenting.

import { chat } from "./openrouter";

// Latency matters most here: gpt-oss-120b on Cerebras/Groq answers in ~0.5s (Haiku ~1.2s).
const MODEL = process.env.OPENROUTER_MODEL || "openai/gpt-oss-120b";
const PROVIDERS = (process.env.OPENROUTER_PROVIDERS ?? "cerebras,groq").split(",").filter(Boolean);
const REASONING_EFFORT = process.env.OPENROUTER_REASONING_EFFORT || "low";
const COUNT = 5;

const SYSTEM_PROMPT = `You are the autocomplete engine inside a minimal writing app. You predict what the writer will type next.

Return exactly ${COUNT} alternative continuations as JSON: {"suggestions": ["...", "..."]}. Output nothing else.

Rules:
- Each continuation is the exact text to insert at the cursor, in the writer's voice, tense and language.
- The text before the cursor plus your continuation must read as one correct, natural sentence. Check the join: the first words have to fit grammatically right after the last words before the cursor (after "I'm looking forward", "to seeing you" fits, "seeing you" does not).
- Keep each short: finish the current sentence (roughly 4-15 words). Never more than one sentence.
- Make the options meaningfully different (different ideas or directions), best first.
- Never repeat text that is already before the cursor.
- Never invent specific facts (surnames, dates, places, numbers, people) that are not in the text or the writer profile. Use the exact spellings from the profile.
- If the text looks finished or nothing natural follows (e.g. right after a sign-off and name), return {"suggestions": []}.`;

export type SuggestInput = {
  before: string;
  after: string;
  /** Writer profile (markdown) — who the writer is and how they write. */
  profile?: string;
  /** Suggestions already shown for this spot; the model is asked for different ones. */
  exclude?: string[];
  signal?: AbortSignal;
};

export async function suggest({ before, after, profile, exclude = [], signal }: SuggestInput) {
  // The (possibly unfinished) word right before the cursor. We ask the model to
  // repeat it and strip it again ourselves, so spacing never depends on the model.
  const partial = before.match(/[\p{L}\p{N}'’-]+$/u)?.[0] ?? "";
  const startRule = partial
    ? `The last word before the cursor is "${partial}". It is usually already complete (like "on" or "to"); only treat it as unfinished if it is clearly not a word yet (like "recommendat"). Start every suggestion by repeating that word — exactly as typed if complete, or completed if unfinished — then continue. Example: after "ideas on" start with "on improving…"; after "recommendat" start with "recommendation, …".`
    : "Start every suggestion with the next word, without a leading space.";

  const user = [
    `<before_cursor>${before.slice(-3000)}</before_cursor>`,
    `<after_cursor>${after.slice(0, 500)}</after_cursor>`,
    startRule,
    exclude.length
      ? `The writer already skipped these continuations. Give ${COUNT} new ones that take different directions from all of them:\n${exclude.map((e) => `- ${e}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  // The profile goes in the system message: it changes rarely, so this prefix stays stable.
  const system = profile?.trim()
    ? `${SYSTEM_PROMPT}

<writer_profile>
${profile.trim()}
</writer_profile>

Use the profile for the writer's voice, their name, and exact spellings. Phrases quoted in the profile are examples of how the writer sounds, not text to paste in: write a continuation that fits this sentence. Only bring in people, projects or topics from the profile when the text being written is already about them; never steer a sentence toward them. The text being written always takes priority over the profile.`
    : SYSTEM_PROMPT;

  const content = await chat({
    model: MODEL,
    maxTokens: 2000,
    reasoningEffort: REASONING_EFFORT,
    providers: PROVIDERS,
    signal,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const skipped = new Set(exclude);
  return parseSuggestions(content, before, partial).filter((s) => !skipped.has(s));
}

function parseSuggestions(content: string, before: string, partial: string): string[] {
  let list: unknown[] | null = null;
  const json = content.match(/\{[\s\S]*\}/);
  try {
    if (json) list = JSON.parse(json[0]).suggestions ?? [];
  } catch {
    // fall through to line parsing
  }
  // An empty list is a valid answer ("nothing to add"); only fall back if JSON failed.
  if (!Array.isArray(list)) list = content.split("\n");

  const seen = new Set<string>();
  return list
    .filter((s): s is string => typeof s === "string")
    .map((s) => attach(s.replace(/\s+/g, " ").trim(), before, partial))
    .filter((s) => s.trim() && !seen.has(s) && seen.add(s))
    .slice(0, COUNT);
}

// Turn a suggestion into the exact text to insert at the cursor, with correct spacing.
function attach(s: string, before: string, partial: string): string {
  if (!partial) s = stripRepeat(before, s);
  if (!s) return "";
  if (partial) {
    // Model repeated the current word as asked: keep only what comes after it.
    if (s.toLowerCase().startsWith(partial.toLowerCase())) return s.slice(partial.length);
    return " " + s; // it ignored the rule: treat as a new word
  }
  if (!before || /\s$/.test(before)) return s;
  // After punctuation like "bit." we need a space, unless the suggestion starts with punctuation.
  return /^[.,!?;:)\]}'"’”…]/.test(s) ? s : " " + s;
}

// Drop words the model repeated from right before the cursor ("…Thanks, Elias " + "Elias Carter").
function stripRepeat(before: string, s: string): string {
  const norm = (words: string[]) => words.join(" ").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");
  const prev = before.trim().split(/\s+/).slice(-6);
  const next = s.trim().split(/\s+/);
  for (let k = Math.min(prev.length, next.length); k >= 1; k--) {
    if (norm(prev.slice(-k)) === norm(next.slice(0, k))) return next.slice(k).join(" ");
  }
  return s;
}
