// Dry run of the profile rewrite (src/lib/profile.ts) on the real profile: reads it and
// the latest entry, asks for the rewrite the editor's next sync would make, and saves the
// draft to data/eval/profile-draft.md without touching the stored profile, to compare
// with the real one.
//
//   pnpm tsx --env-file=.env.local scripts/profile-draft.ts [--from current|empty]
//
// --from empty rebuilds from nothing, to see what the evidence alone gives.

import { writeFileSync, mkdirSync } from "node:fs";
import { draftProfile, readProfile } from "../src/lib/profile";
import { db, ENTRIES_TABLE } from "../src/lib/supabase";

async function main() {
  const fromEmpty = process.argv.includes("empty");
  const current = fromEmpty ? "" : await readProfile();
  const { data, error } = await db().from(ENTRIES_TABLE).select("content").order("updated_at", { ascending: false }).limit(1);
  if (error) throw new Error(error.message);
  const text = (data?.[0]?.content as string | undefined) ?? "";
  const draft = await draftProfile({ text, accepted: [], dismissed: [] }, current);
  mkdirSync("data/eval", { recursive: true });
  writeFileSync("data/eval/profile-draft.md", `${draft}\n`);
  console.log(`Profile now ${current.length} chars; draft ${draft.length + 1} chars → data/eval/profile-draft.md (not saved to the database)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
