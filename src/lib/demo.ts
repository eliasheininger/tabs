// The public demo: what the deployed site starts from, and what it's reset to every
// night (/api/demo/reset, a Vercel cron). A made-up writer with a basic style, and a
// few short entries left unfinished so a visitor can open one and keep writing.
// Only runs with DEMO_MODE=true, and only on the plain tables (no prefix), so it can never
// wipe a self-hosted copy or a private_* table set.

import { db, DEMO_MODE, ENTRIES_TABLE, PROFILE_TABLE, titleFrom } from "./supabase";

export const DEMO_PROFILE = `# Writer profile

## About the writer
- Sam, a product designer at a small software company
- Writes in English

## Voice and style
- Friendly and direct; short sentences, plain words
- Casual in messages ("Hey", "Thanks!"), a little more careful in docs
- Uses contractions; bullet points for anything with more than two items

## Recurring topics
- Product updates, design reviews, weekly notes

## People
- Maya (manager)
- Jonas (engineer)

## Projects and work
- Redesigning the onboarding flow

## Phrasing and vocabulary
- "Quick update:"
- "Let me know what you think"

## Spellings
- Figma
- Jonas

## Suggestion preferences
`;

export const DEMO_ENTRIES = [
  `# Weekly notes

Quick update: the new onboarding screens are in Figma and ready for review. Jonas started on the first two steps today, and`,
  `Hey Maya,

Thanks for the feedback on the welcome screen. I tried the shorter headline you suggested and`,
  `# Why we're simplifying onboarding

Most people who sign up never finish setting up their account. They`,
  `# Ideas for next week

- Test the new sign-up flow with five people
- `,
];

/** Puts the demo back to its starting point: the profile above and only these entries. */
export async function resetDemo(): Promise<void> {
  if (!DEMO_MODE) throw new Error("Refusing to reset: DEMO_MODE isn't on, so this isn't the public demo.");
  if (ENTRIES_TABLE !== "entries" || PROFILE_TABLE !== "writer_profile") {
    throw new Error("Refusing to reset: SUPABASE_TABLE_PREFIX is set, so these aren't the demo tables.");
  }
  const now = Date.now();
  const del = await db().from(ENTRIES_TABLE).delete().not("id", "is", null);
  if (del.error) throw new Error(del.error.message);
  // Newest first in the list, in the order above.
  const rows = DEMO_ENTRIES.map((content, i) => {
    const at = new Date(now - i * 3_600_000).toISOString();
    return { content, title: titleFrom(content), created_at: at, updated_at: at };
  });
  const ins = await db().from(ENTRIES_TABLE).insert(rows);
  if (ins.error) throw new Error(ins.error.message);
  const up = await db()
    .from(PROFILE_TABLE)
    .upsert({ id: 1, markdown: DEMO_PROFILE, updated_at: new Date(now).toISOString() });
  if (up.error) throw new Error(up.error.message);
}
