// Suggestion engine: builds the prompt and calls OpenRouter.
// Tweak MODEL / SYSTEM_PROMPT here (or via env) while experimenting.

import { chat } from "./openrouter";

// Latency matters most here: Qwen3.8-27B on Cerebras answers in ~0.35s with thinking off,
// and its wording is plainer than gpt-oss-120b's. Claude Haiku 5.5 is a bit better still
// but takes ~1s.
export const MODEL = process.env.OPENROUTER_MODEL || "qwen/qwen3.8-27b";
export const PROVIDERS = (process.env.OPENROUTER_PROVIDERS ?? "cerebras").split(",").filter(Boolean);
// "none" turns thinking off (hybrid models such as Qwen, GLM or Haiku think by default).
// Off by default only for the default model: some models refuse it (gpt-oss, GLM-5.3…),
// so a model set in env without an effort keeps its own default.
export const REASONING_EFFORT =
  process.env.OPENROUTER_REASONING_EFFORT || (process.env.OPENROUTER_MODEL ? undefined : "none");
// JSON mode (response_format json_object) makes Qwen always answer in JSON, but
// OpenRouter then routes it away from Cerebras: p50 2.0s instead of 0.3s. Off unless
// OPENROUTER_JSON=1 (for a provider that supports it fast); parseSuggestions drops the
// thinking-aloud lines instead.
export const JSON_MODE = process.env.OPENROUTER_JSON === "1";
const COUNT = 5;
// Suggestion length in words (SUGGEST_WORDS=min-max). Longer ones are rarely right word
// for word, but their first words are right about as often as a short one's, so they give
// the writer more to take.
const [MIN_WORDS, MAX_WORDS] = (process.env.SUGGEST_WORDS || "4-7").split("-").map(Number);

// Modelled on Codex's prompt suggestion prompt (openai/codex, codex-rs/tui/assets/
// prompt_suggestion.txt): say it's an app request, say how the suggestion is shown,
// predict from the whole text, make the move the text supports, no invented agenda,
// grounded over generic, empty only when every move is arbitrary.
const SYSTEM_PROMPT = `This is an app-generated request for an inline writing suggestion. The writer did not write this message.

Your suggestions appear as grey text right after the writer's cursor. They can accept one with Tab, switch to another, or ignore them and keep typing; nothing is inserted unless they accept it.

Predict the next words this writer will actually type, from the whole text so far. Before choosing, work out what the text is doing at the cursor: finishing the current sentence, giving the reason, example or detail the last sentence sets up, adding the next item of a list, answering a question it just asked, or closing a message. Choose the move the text itself supports, in this writer's own words, tense and language. Stock phrases that pivot away from the point ("Let me know", "Feel free to", "This could also") are only right when the text is actually wrapping up. Keep the names, terms and spellings the text and the writer profile already use, without inventing facts (names, dates, places, numbers) or a new topic.

Each suggestion is the exact text to insert at the cursor. Mid-sentence, its first word must fit grammatically right after the last word before the cursor (after "I'm looking forward", "to seeing you" fits, "seeing you" does not). After a finished sentence, it starts the next sentence with a capital letter, never a clause tacked onto the finished one. Aim for ${MIN_WORDS} to ${MAX_WORDS} words, never more than ${MAX_WORDS} (a word repeated from before the cursor doesn't count), and stop at a natural break: the end of a phrase, clause or sentence. Fewer than ${MIN_WORDS} only when the sentence really ends sooner; never a lone word that only starts a thought ("But", "The", "I"). End with . ! or ? only when the sentence really ends there. Never repeat text already before the cursor.

Set suggestions to ${COUNT} different continuations (different next words), most likely first, as JSON only: {"suggestions": ["...", "..."]}. No explanation. Prefer a grounded prediction; return {"suggestions": []} only if the text is finished or every concrete next move is arbitrary.`;

export type SuggestInput = {
  before: string;
  after: string;
  /** Writer profile (markdown) — who the writer is and how they write. */
  profile?: string;
  /** Suggestions already shown for this spot; the model is asked for different ones. */
  exclude?: string[];
  signal?: AbortSignal;
};

/** The system and user messages for one suggestion request. Pure, so `pnpm check:prompt` can pin them. */
export function buildMessages({ before, after, profile, exclude = [] }: Omit<SuggestInput, "signal">) {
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
  // projects and spellings only once the text mentions them (else the model steers every
  // entry toward them).
  const relevant = profile?.trim() ? relevantProfile(profile, `${before}\n${after}`, partial) : "";
  const system = relevant
    ? `${SYSTEM_PROMPT}

<writer_profile>
${relevant}
</writer_profile>

${PROFILE_NOTE}`
    : SYSTEM_PROMPT;

  return { system, user, partial, state };
}

const PROFILE_NOTE =
  "The profile tells you HOW the writer writes (voice, tone, name, spellings), never WHAT to write about. The topic comes only from the text before the cursor: continue that text's own subject and argument, even if it is something the profile never mentions. Phrases quoted in the profile are examples of how the writer sounds, not text to paste in.";

export async function suggest({ signal, ...input }: SuggestInput) {
  const { before, exclude = [] } = input;
  const { system, user, partial, state } = buildMessages(input);

  const content = await chat({
    model: MODEL,
    // Five short suggestions are ~100 tokens; thinking needs room on top. OpenRouter holds
    // credit for the whole cap while a request is in flight, so keep it tight.
    maxTokens: REASONING_EFFORT === "none" ? 300 : 2000,
    reasoningEffort: REASONING_EFFORT,
    providers: PROVIDERS,
    json: JSON_MODE,
    signal,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  const skipped = new Set(exclude);
  return parseSuggestions(content, before, partial)
    .filter((s) => !skipped.has(s))
    .filter((s) => state !== "sentence-end" || startsSentence(s))
    .filter((s) => !repeatsBefore(s, before, partial));
}

/** Lowercase words without punctuation, for comparing text loosely. */
function looseWords(s: string): string[] {
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]+/gu, ""))
    .filter(Boolean);
}

/**
 * Whether a suggestion (3+ words, with the word it completes) is already in the last
 * ~300 characters before the cursor, word for word: "…meet next week to go over it" +
 * "could meet next week to go over it". An output filter, not a prompt change. Shorter
 * ones ("and the", "Thanks,") repeat legitimately.
 */
export function repeatsBefore(suggestion: string, before: string, partial = ""): boolean {
  const words = looseWords(partial + suggestion);
  if (words.length < 3) return false;
  const tail = looseWords(before.slice(0, before.length - partial.length).slice(-300));
  for (let i = 0; i + words.length <= tail.length; i++) {
    if (words.every((w, j) => tail[i + j] === w)) return true;
  }
  return false;
}

// Profile sections (see src/lib/profile.ts) by how they're used for one suggestion.
const TOPIC_SECTIONS = new Set(["recurring topics"]); // never: pure steering
const MENTION_SECTIONS = new Set(["people", "projects and work", "spellings"]); // only lines the text mentions

/** The profile cut down to what this text needs: voice always, people/projects/spellings only when mentioned. */
export function relevantProfile(profile: string, text: string, partial = ""): string {
  const lower = text.toLowerCase();
  const prefix = partial.length >= 2 ? partial.toLowerCase() : null;
  // The writer's own name is everywhere in their text; it doesn't make a line relevant.
  // Every capitalized word of "About the writer" counts as their own.
  const about = /^##\s+about the writer\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(profile)?.[1] ?? "";
  const own = new Set((about.match(/[\p{Lu}][\p{L}'’-]{2,}/gu) ?? []).map((w) => w.toLowerCase()));
  // Names in a line: capitalized words, except a plain first word ("Shares a …"), but
  // including a labelled one ("Sarah: …"). A line counts if the text uses one of them,
  // or the word being typed is the start of one ("Marg" → "Margarethe").
  const escape = (n: string) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const mentioned = (line: string) => {
    const words = line.replace(/^\s*[-*]\s*/, "").match(/[\p{Lu}][\p{L}\p{N}'’-]{2,}:?/gu) ?? [];
    const body = line.replace(/^\s*[-*]\s*/, "");
    return words.some((w, i) => {
      const isLabel = w.endsWith(":");
      const name = w.replace(/:$/, "");
      if (i === 0 && body.startsWith(name) && !isLabel && !/^\S+$/.test(body.trim())) return false;
      const n = name.toLowerCase();
      if (own.has(n) && section !== "spellings") return false;
      return new RegExp(`(^|[^\\p{L}])${escape(n)}`, "u").test(lower) || (prefix && n.startsWith(prefix));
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
  start: "Cursor: at the very start of the text. Write its first words.",
  "new-line": "Cursor: at the start of a new line. Write the first words of that line, starting with a capital letter.",
  "sentence-end":
    "Cursor: right after a FINISHED sentence. Every suggestion must be the first words of a NEW sentence, starting with a capital letter. Do not continue the previous sentence.",
  "mid-sentence": "Cursor: in the middle of a sentence. Give the next words of that same sentence so the join reads naturally.",
};

// A new sentence starts with a capital letter, a digit, or an opening quote/bracket.
function startsSentence(s: string): boolean {
  return /^\s*["'‘“(\[]?[\p{Lu}\p{N}]/u.test(s);
}

// A JSON string body ("say \"hi\"") back to text; left as is if it doesn't parse.
function unquote(body: string): string {
  try {
    return JSON.parse(`"${body}"`);
  } catch {
    return body;
  }
}

const NARRATION =
  /^(\*\*|#|[-*•]\s|\d+[.)]\s|(so|therefore|since|let's|let me|given|thus|okay|ok so|first,|now,)\b)|:\s*$|\b(the (user|writer|assistant|task|cursor|context|profile|email|message|text)|suggestions?|predict|continuation|likely|expected|is to)\b/i;

export function parseSuggestions(content: string, before: string, partial: string): string[] {
  let list: unknown[] | null = null;
  const json = content.match(/\{[\s\S]*\}/);
  try {
    if (json) list = JSON.parse(json[0]).suggestions ?? [];
  } catch {
    // handled below
  }
  // Broken JSON (Qwen sometimes adds a stray "]" or drops the "}"): take the quoted
  // strings after the key.
  const at = content.indexOf('"suggestions"');
  if (!Array.isArray(list) && at >= 0) {
    list = [...content.slice(at + 13).matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => unquote(m[1]));
  }
  // An empty list is a valid answer ("nothing to add"); only fall back if JSON failed.
  // Never show JSON itself as a suggestion.
  // With thinking off, Qwen sometimes thinks aloud in plain text instead ("The user is
  // writing a bug report…", "**Context:**", "Therefore, the first step…"): if any line
  // reads like that, the whole answer is thinking, not suggestions.
  if (!Array.isArray(list)) {
    const lines = content.split("\n").filter((l) => l.trim() && !/[{}[\]]/.test(l));
    list = lines.some((l) => NARRATION.test(l.trim())) ? [] : lines;
  }

  const seen = new Set<string>();
  return list
    .filter((s): s is string => typeof s === "string")
    .map((s) => attach(s.replace(/\s+/g, " ").trim(), before, partial))
    .filter((s) => s.trim() && !seen.has(s) && seen.add(s))
    // When the JSON breaks, the model's notes to itself can land here ("The writer is…").
    .filter((s) => s.trim().split(/\s+/).length <= 2 * MAX_WORDS)
    .slice(0, COUNT);
}

// Turn a suggestion into the exact text to insert at the cursor, with correct spacing.
export function attach(s: string, before: string, partial: string): string {
  // The model sometimes repeats words from right before the cursor, up to the whole
  // sentence ("Hi I'm Sam" → "Hi I'm Sam and I wanted…"). Drop that first.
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
// suggestion starts with punctuation ("Sam" + ", thanks").
function join(before: string, s: string): string {
  if (!before || /\s$/.test(before)) return s;
  return /^[.,!?;:)\]}'"’”…]/.test(s) ? s : " " + s;
}

// Drop words the model repeated from right before the cursor ("…Thanks, Sam " + "Sam Carter"),
// keeping punctuation it added to the last repeated word ("Sam" + "Sam, thanks" → ", thanks").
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
