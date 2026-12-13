// No-regression check for the suggestion prompt: buildMessages() must build exactly the
// system and user messages in scripts/fixtures/prompt-snapshot.json, byte for byte, so a
// refactor can't change the prompt by accident and `pnpm eval` numbers stay comparable.
//
//   pnpm check:prompt            # compare
//   pnpm check:prompt --update   # after an intended prompt change: rewrite the snapshot
//
// The inputs are synthetic (no private writing); add one by appending to the JSON and
// running --update.

import { readFileSync, writeFileSync } from "node:fs";
import type { SuggestInput } from "../src/lib/suggest";

const SNAPSHOT = "scripts/fixtures/prompt-snapshot.json";
type Case = { name: string; input: Omit<SuggestInput, "signal">; system: string; user: string };

async function main() {
  // The suggestion length is in the system prompt; check the default.
  delete process.env.SUGGEST_WORDS;
  const { buildMessages } = await import("../src/lib/suggest");

  const { cases } = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as { cases: Case[] };

  if (process.argv.includes("--update")) {
    const updated = cases.map(({ name, input }) => {
      const { system, user } = buildMessages(input);
      return { name, input, system, user };
    });
    writeFileSync(SNAPSHOT, JSON.stringify({ cases: updated }, null, 2) + "\n");
    console.log(`Rewrote ${SNAPSHOT} (${cases.length} cases).`);
    return;
  }

  let failures = 0;
  for (const c of cases) {
    const got = buildMessages(c.input);
    for (const part of ["system", "user"] as const) {
      if (got[part] === c[part]) continue;
      failures++;
      const at = [...got[part]].findIndex((ch, i) => ch !== c[part][i]);
      console.error(`✗ ${c.name}: ${part} message differs at char ${at}`);
      console.error(`    expected: ${JSON.stringify(c[part].slice(Math.max(0, at - 40), at + 60))}`);
      console.error(`    got:      ${JSON.stringify(got[part].slice(Math.max(0, at - 40), at + 60))}`);
    }
  }

  if (failures) {
    console.error(`\n${failures} difference(s). If the prompt change is intended, run: pnpm check:prompt --update`);
    process.exit(1);
  }
  console.log(`✓ Prompt unchanged for ${cases.length} cases.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
