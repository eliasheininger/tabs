// Suggestion engine: builds the prompt and calls OpenRouter.
// Tweak MODEL / SYSTEM_PROMPT here (or via env) while experimenting.

import { chat } from "./openrouter";

// Latency matters most here: gpt-oss-120b on Cerebras/Groq answers in ~0.5s (Haiku ~1.2s).
const MODEL = process.env.OPENROUTER_MODEL || "openai/gpt-oss-120b";
const PROVIDERS = (process.env.OPENROUTER_PROVIDERS ?? "cerebras,groq").split(",").filter(Boolean);
// "none" for models that don't reason (Llama, Qwen instruct…): no reasoning parameter is sent.
const REASONING_EFFORT = process.env.OPENROUTER_REASONING_EFFORT || "low";
const COUNT = 5;

const SYSTEM_PROMPT = `You are the autocomplete engine inside a minimal writing app. You predict what the writer will type next.

Return exactly ${COUNT} alternative continuations as JSON: {"suggestions": ["...", "..."]}. Output nothing else.

Rules:
- Each continuation is the exact text to insert at the cursor, in the writer's voice, tense and language.
- The user message says where the cursor is. Follow it exactly:
  - Mid-sentence: continue that same sentence. The first words must fit grammatically right after the last words before the cursor (after "I'm looking forward", "to seeing you" fits, "seeing you" does not).
  - After a finished sentence (it ends with . ! or ?): start the NEXT sentence, with a capital letter. Never tack a clause onto the finished sentence ("which…", "and…", "so…", "making…", "allowing…" are wrong there).
- Keep each short: aim for 3 to 4 words, never more than 4 (a word you repeat from before the cursor doesn't count). Fewer only when that finishes the sentence or a natural phrase; never a lone filler word ("But", "However"). Predict only the next few words the writer is most likely to type, not the rest of the sentence: a short guess is right far more often than a long one. Stopping mid-sentence is expected; only end with . ! or ? when the sentence really ends within those words.
  - Good: after "I think the biggest problem with remote work is" → "the lack of structure", "staying focused at home", "that nobody talks anymore". Bad: "the lack of spontaneous collaboration that fuels creativity." (too long), "the lack" (too little).
- Make the options meaningfully different (different likely next words), most likely first.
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
  const state = cursorState(before);
  const startRule = partial
    ? `The last word before the cursor is "${partial}". It is usually already complete (like "on" or "to"); only treat it as unfinished if it is clearly not a word yet (like "recommendat"). Start every suggestion by repeating that word — exactly as typed if complete, or completed if unfinished — then continue. Example: after "ideas on" start with "on improving…"; after "recommendat" start with "recommendation, …".`
    : "Start every suggestion with its first word, without a leading space.";

  const user = [
    `<before_cursor>${before.slice(-3000)}</before_cursor>`,
    `<after_cursor>${after.slice(0, 500)}</after_cursor>`,
    CURSOR_HINT[state],
    startRule,
    exclude.length
      ? `The writer already skipped these continuations. Give ${COUNT} new ones that take different directions from all of them:\n${exclude.map((e) => `- ${e}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  // Only the parts of the profile that fit this text: its voice always, its people,
  // projects and spellings only once the text mentions them (else the model steers
  // every entry toward them).
  const relevant = profile?.trim() ? relevantProfile(profile, `${before}\n${after}`, partial) : "";
  const system = relevant
    ? `${SYSTEM_PROMPT}

<writer_profile>
${relevant}
</writer_profile>

The profile tells you HOW the writer writes (voice, tone, name, spellings), never WHAT to write about. The topic comes only from the text before the cursor: continue that text's own subject and argument, even if it is something the profile never mentions. Phrases quoted in the profile are examples of how the writer sounds, not text to paste in.`
    : SYSTEM_PROMPT;

  const content = await chat({
    model: MODEL,
    maxTokens: 2000,
    reasoningEffort: REASONING_EFFORT === "none" ? undefined : REASONING_EFFORT,
    providers: PROVIDERS,
    signal,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const skipped = new Set(exclude);
  return parseSuggestions(content, before, partial)
    .filter((s) => !skipped.has(s))
    .filter((s) => state !== "sentence-end" || startsSentence(s));
}

// Profile sections (see src/lib/profile.ts) by how they're used for one suggestion.
const TOPIC_SECTIONS = new Set(["recurring topics"]); // never: pure steering
const MENTION_SECTIONS = new Set(["people", "projects and work", "spellings"]); // only lines the text mentions

/** The profile cut down to what this text needs: voice always, people/projects/spellings only when mentioned. */
export function relevantProfile(profile: string, text: string, partial = ""): string {
  const lower = text.toLowerCase();
  const prefix = partial.length >= 2 ? partial.toLowerCase() : null;
  // The writer's own name is everywhere in their text; it doesn't make a line relevant.
  const about = /^##\s+about the writer\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(profile)?.[1] ?? "";
  const own = new Set((about.match(/[\p{Lu}][\p{L}'’-]{2,}/gu) ?? []).map((w) => w.toLowerCase()));
  // Names in a line: capitalized words, except a plain first word ("Shares a …"), but
  // including a labelled one ("Sarah: …"). A line counts if the text uses one of them,
  // or the word being typed is the start of one ("Heini" → "Heininger").
  const mentioned = (line: string) => {
    const words = line.replace(/^\s*[-*]\s*/, "").match(/[\p{Lu}][\p{L}\p{N}'’-]{2,}:?/gu) ?? [];
    const body = line.replace(/^\s*[-*]\s*/, "");
    return words.some((w, i) => {
      const isLabel = w.endsWith(":");
      const name = w.replace(/:$/, "");
      if (i === 0 && body.startsWith(name) && !isLabel && !/^\S+$/.test(body.trim())) return false;
      const n = name.toLowerCase();
      if (own.has(n) && section !== "spellings") return false;
      return new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "u").test(lower) || (prefix && n.startsWith(prefix));
    });
  };

  const out: string[] = [];
  let section = "";
  let buffer: string[] = [];
  const flush = () => {
    const bullets = buffer.filter((l) => l.trim());
    if (TOPIC_SECTIONS.has(section)) bullets.length = 0;
    const keep = MENTION_SECTIONS.has(section) ? bullets.filter(mentioned) : bullets;
    if (keep.length) out.push(`## ${section.replace(/^./, (c) => c.toUpperCase())}`, ...keep, "");
    buffer = [];
  };
  for (const line of profile.split("\n")) {
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      section = heading[1].trim().toLowerCase();
    } else if (!/^#\s/.test(line)) buffer.push(line);
  }
  flush();
  return out.join("\n").trim();
}

// Where the cursor is, worked out in code: the small model is bad at noticing that
// the sentence before it already ended, and then tacks on "which…" clauses.
type CursorState = "start" | "new-line" | "sentence-end" | "mid-sentence";

// "e.g." or "Mr." end in a period without ending the sentence.
const ABBREVIATION = /\b(e\.g|i\.e|etc|vs|mr|mrs|ms|dr|st|no|approx|ca)\.$/i;

export function cursorState(before: string): CursorState {
  if (!before.trim()) return "start";
  if (/\n[ \t]*$/.test(before)) return "new-line";
  const end = before.trimEnd();
  if (/[.!?…]["'’”)\]]*$/.test(end) && !ABBREVIATION.test(end)) return "sentence-end";
  return "mid-sentence";
}

const CURSOR_HINT: Record<CursorState, string> = {
  start: "Cursor: at the very start of the text. Write its first few words.",
  "new-line": "Cursor: at the start of a new line. Write the first few words of that line, starting with a capital letter.",
  "sentence-end":
    "Cursor: right after a FINISHED sentence. Every suggestion must be the first few words of a NEW sentence, starting with a capital letter. Do not continue the previous sentence.",
  "mid-sentence": "Cursor: in the middle of a sentence. Give the next few words of that same sentence so the join reads naturally.",
};

// A new sentence starts with a capital letter, a digit, or an opening quote/bracket.
function startsSentence(s: string): boolean {
  return /^\s*["'‘“(\[]?[\p{Lu}\p{N}]/u.test(s);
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
export function attach(s: string, before: string, partial: string): string {
  // The model sometimes repeats words from right before the cursor, up to the whole
  // sentence ("Hi I'm Elias" → "Hi I'm Elias and I wanted…"). Drop that first.
  const stripped = stripRepeat(before, s);
  if (stripped !== s) return stripped ? join(before, stripped) : "";
  if (!s) return "";
  if (partial) {
    // Model completed an unfinished word ("recommendat" → "recommendation, …"): keep the rest.
    if (s.toLowerCase().startsWith(partial.toLowerCase())) return s.slice(partial.length);
    return " " + s; // it ignored the rule: treat as a new word
  }
  return join(before, s);
}

// A space between the text and the suggestion, unless one is there already or the
// suggestion starts with punctuation ("Elias" + ", thanks").
function join(before: string, s: string): string {
  if (!before || /\s$/.test(before)) return s;
  return /^[.,!?;:)\]}'"’”…]/.test(s) ? s : " " + s;
}

// Drop words the model repeated from right before the cursor ("…Thanks, Elias " + "Elias Carter"),
// keeping punctuation it added to the last repeated word ("Elias" + "Elias, thanks" → ", thanks").
function stripRepeat(before: string, s: string): string {
  const norm = (words: string[]) => words.join(" ").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");
  const trailing = (word = "") => word.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? "";
  const prev = before.trim().split(/\s+/).slice(-12);
  const next = s.trim().split(/\s+/);
  for (let k = Math.min(prev.length, next.length); k >= 1; k--) {
    if (norm(prev.slice(-k)) !== norm(next.slice(0, k))) continue;
    const extra = trailing(next[k - 1]).slice(trailing(prev.at(-1)).length);
    return (extra + " " + next.slice(k).join(" ")).trim();
  }
  return s;
}
