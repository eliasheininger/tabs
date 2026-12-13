// Suggestion eval: how often would the writer have accepted what Tabs suggested?
//
// Cuts your real entries at random word boundaries, asks the real suggestion engine
// (src/lib/suggest.ts, same prompt, model and profile handling as the app) what comes
// next, and compares that with what you actually wrote. A suggestion only counts as a
// hit when every one of its words matches: a half-right suggestion gets dismissed.
//
//   pnpm eval                      # 300 cases, with the writer profile
//   pnpm eval --no-profile         # same cases, no profile (does the profile help?)
//   pnpm eval --label qwen         # name the run; set OPENROUTER_MODEL=… to try a model
//   SUGGEST_WORDS=4-7 pnpm eval    # try another suggestion length (words, min-max)
//   pnpm eval --n 200 --fresh      # draw a new, bigger case set
//   pnpm eval --examples 15        # print more misses and hits
//
// The cases are saved once (data/eval/cases.json) and reused, so runs are comparable:
// change the prompt or model, run again, compare. Every run is appended to
// data/eval/history.tsv and saved in full under data/eval/runs/. data/ is gitignored:
// it holds your writing.
//
// Caveat: text you wrote by accepting suggestions is in the entries too, which
// flatters the model a little.

import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { suggest, cursorState } from "../src/lib/suggest";
import { readProfile } from "../src/lib/profile";
import { db, ENTRIES_TABLE } from "../src/lib/supabase";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const N = Number(option("n", "300"));
const SEED = Number(option("seed", "1"));
const CONCURRENCY = Number(option("concurrency", "6"));
const EXAMPLES = Number(option("examples", "8"));
const USE_PROFILE = !flag("no-profile");
const LABEL = option("label", USE_PROFILE ? "baseline" : "no-profile");
const MODEL = process.env.OPENROUTER_MODEL || "qwen/qwen3.8-27b";

const DIR = "data/eval";
const CASES = `${DIR}/cases.json`;

type Case = { id: string; entry: string; before: string; truth: string; state: string };
type Result = Case & { suggestions: string[]; ms: number; error?: string; hit: number; firstWord: boolean; prefixWords: number };

// ---- cases ----------------------------------------------------------------------

// Small seeded RNG, so --fresh with the same seed draws the same cases.
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function drawCases(): Promise<Case[]> {
  const { data, error } = await db().from(ENTRIES_TABLE).select("id, content");
  if (error) throw new Error(error.message);
  const random = rng(SEED);
  // Every place the writer could have paused: right after a space or line break,
  // with some text before it and at least one word after it on the same line.
  const spots: Omit<Case, "id">[] = [];
  for (const { id, content } of data as { id: string; content: string }[]) {
    for (const m of content.matchAll(/\s+/g)) {
      const cut = m.index! + m[0].length;
      const before = content.slice(0, cut);
      const truth = content.slice(cut).split("\n")[0].trim();
      if (before.trim().length < 30 || !truth) continue;
      spots.push({ entry: id, before, truth, state: cursorState(before) });
    }
  }
  // Shuffle (longer entries get more cases, as they have more spots), then take N with
  // a fair share of starts of sentences and lines: they're rare spots but the ones
  // where sign-offs, names and greetings happen. Mid-sentence fills the rest.
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const of = (state: string) => spots.filter((s) => s.state === state);
  const ends = [...of("sentence-end").slice(0, Math.round(N * 0.2)), ...of("new-line").slice(0, Math.round(N * 0.2))];
  const picked = [...ends, ...of("mid-sentence").slice(0, N - ends.length)];
  return picked.map((c, i) => ({ id: String(i + 1), ...c }));
}

// ---- scoring --------------------------------------------------------------------

// Words compared case-insensitively, without surrounding punctuation or markdown marks.
const words = (s: string) =>
  s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter(Boolean);

/** How many leading words of the suggestion match what was written. */
function matching(suggestion: string, truth: string): { full: boolean; prefix: number } {
  const s = words(suggestion);
  const t = words(truth);
  let n = 0;
  while (n < s.length && n < t.length && s[n] === t[n]) n++;
  return { full: s.length > 0 && n === s.length, prefix: n };
}

function score(c: Case, suggestions: string[]): Pick<Result, "hit" | "firstWord" | "prefixWords"> {
  // hit: position (1–5) of the first fully right suggestion, 0 if none.
  const hit = suggestions.findIndex((s) => matching(s, c.truth).full) + 1;
  const top = suggestions[0] ? matching(suggestions[0], c.truth) : { full: false, prefix: 0 };
  return { hit, firstWord: top.prefix > 0, prefixWords: top.prefix };
}

// ---- run ------------------------------------------------------------------------

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
        process.stdout.write(`\r  ${++done}/${items.length}`);
      }
    }),
  );
  process.stdout.write("\r");
  return out;
}

const pct = (n: number, of: number) => (of ? `${((100 * n) / of).toFixed(1)}%` : "–");
const quantile = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};
const short = (s: string, n: number) => (s.length > n ? "…" + s.slice(-n) : s).replace(/\n/g, "⏎");

async function main() {
  mkdirSync(`${DIR}/runs`, { recursive: true });
  let cases: Case[];
  if (!existsSync(CASES) || flag("fresh")) {
    cases = await drawCases();
    writeFileSync(CASES, JSON.stringify(cases, null, 2));
    console.log(`Drew ${cases.length} cases from your entries → ${CASES}`);
  } else {
    cases = JSON.parse(readFileSync(CASES, "utf8"));
  }

  const profile = USE_PROFILE ? await readProfile() : "";
  console.log(`Run "${LABEL}": ${cases.length} cases, ${MODEL}, profile ${USE_PROFILE ? `on (${profile.length} chars)` : "off"}`);

  const results = await pool(cases, CONCURRENCY, async (c): Promise<Result> => {
    const start = performance.now();
    try {
      const suggestions = await suggest({ before: c.before, after: "", profile });
      return { ...c, suggestions, ms: performance.now() - start, ...score(c, suggestions) };
    } catch (e) {
      return { ...c, suggestions: [], ms: performance.now() - start, error: String(e), hit: 0, firstWord: false, prefixWords: 0 };
    }
  });

  const ok = results.filter((r) => !r.error);
  const shown = ok.filter((r) => r.suggestions.length);
  const top1 = ok.filter((r) => r.hit === 1);
  const any = ok.filter((r) => r.hit > 0);
  const saved = top1.reduce((n, r) => n + r.suggestions[0].trim().length, 0);
  const ms = ok.map((r) => r.ms);

  const rows: [string, string][] = [
    ["Top suggestion right (would Tab)", pct(top1.length, ok.length)],
    ["Any of the 5 right (with ↑/↓)", pct(any.length, ok.length)],
    ["Top suggestion's first word right", pct(ok.filter((r) => r.firstWord).length, ok.length)],
    ["Precision: right when shown", pct(top1.length, shown.length)],
    ["Nothing suggested", pct(ok.length - shown.length, ok.length)],
    ["Characters saved per case", (saved / Math.max(1, ok.length)).toFixed(1)],
    // Leading words of the top suggestion that match: the fair measure across lengths
    // (a long suggestion is rarely right word for word, but its start can be).
    ["Leading words right (top)", (ok.reduce((n, r) => n + r.prefixWords, 0) / Math.max(1, ok.length)).toFixed(2)],
    ["Words per top suggestion", (shown.reduce((n, r) => n + r.suggestions[0].trim().split(/\s+/).length, 0) / Math.max(1, shown.length)).toFixed(1)],
    ["Latency p50 / p90", `${(quantile(ms, 0.5) / 1000).toFixed(2)}s / ${(quantile(ms, 0.9) / 1000).toFixed(2)}s`],
    ["Errors", String(results.length - ok.length)],
  ];
  console.log("");
  for (const [k, v] of rows) console.log(`  ${k.padEnd(36)} ${v}`);

  console.log("\n  By cursor position (top right / any right / n):");
  for (const state of ["mid-sentence", "sentence-end", "new-line"]) {
    const g = ok.filter((r) => r.state === state);
    if (g.length) console.log(`    ${state.padEnd(14)} ${pct(g.filter((r) => r.hit === 1).length, g.length).padStart(6)} ${pct(g.filter((r) => r.hit > 0).length, g.length).padStart(6)}   ${g.length}`);
  }

  // A few concrete cases: what you wrote vs what it offered.
  const show = (title: string, list: Result[]) => {
    if (!list.length || !EXAMPLES) return;
    console.log(`\n  ${title}`);
    for (const r of list.slice(0, EXAMPLES)) {
      console.log(`    …${short(r.before, 50)}▏`);
      console.log(`       wrote: ${r.truth.split(/\s+/).slice(0, 8).join(" ")}`);
      console.log(`     offered: ${r.suggestions.length ? r.suggestions.map((s) => `"${s.trim()}"`).join("  ") : "(nothing)"}`);
    }
  };
  show("Misses", ok.filter((r) => !r.hit && r.suggestions.length));
  show("Hits", top1);
  if (results.length > ok.length) console.log(`\n  First error: ${results.find((r) => r.error)?.error}`);

  // Save the run in full, and one line per run to compare over time.
  const hash = (s: string | Buffer) => createHash("sha1").update(s).digest("hex").slice(0, 7);
  const prompt = hash(readFileSync("src/lib/suggest.ts"));
  const caseSet = hash(JSON.stringify(cases)); // only compare runs on the same case set
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  writeFileSync(`${DIR}/runs/${stamp}-${LABEL}.json`, JSON.stringify({ label: LABEL, model: MODEL, profile: USE_PROFILE, prompt, caseSet, results }, null, 2));
  const history = `${DIR}/history.tsv`;
  if (!existsSync(history)) appendFileSync(history, "time\tlabel\tmodel\tprofile\tsuggest.ts\tcase_set\tcases\ttop1\tany5\tprecision\tempty\tchars_saved\tp50_s\n");
  appendFileSync(
    history,
    [stamp, LABEL, MODEL, USE_PROFILE, prompt, caseSet, ok.length, pct(top1.length, ok.length), pct(any.length, ok.length), pct(top1.length, shown.length), pct(ok.length - shown.length, ok.length), (saved / Math.max(1, ok.length)).toFixed(1), (quantile(ms, 0.5) / 1000).toFixed(2)].join("\t") + "\n",
  );
  console.log(`\n  Saved ${DIR}/runs/${stamp}-${LABEL}.json, added a line to ${history}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
