// The public demo: what the deployed site starts from, and what it's reset to every
// night (/api/demo/reset, a Vercel cron). The owner's own notes and drafts, picked and
// lightly edited to share, with his writer profile, so visitors write as he does. The demo
// is read-only (src/lib/demoMode.ts): visitors can read, and type to try suggestions, but
// nothing is saved. The first two entries are left unfinished to invite that.
// Only runs with DEMO_MODE=true, and only on the plain tables (no prefix), so it can never
// wipe a self-hosted copy or a private_* table set.

import { db, DEMO_MODE, ENTRIES_TABLE, PROFILE_TABLE, titleFrom } from "./supabase";

export const DEMO_PROFILE = `# Writer profile

## About the writer
- Elias. Introduces himself as "Hi I'm Elias".
- Writes in English; German speaker, signs off "Lg".
- Builds software, mostly AI tools.

## Voice and style
- Short, plain sentences; one or two per paragraph, blank line between.
- Casual and honest: "kind of", "right now", "for now", "honestly".
- Opinion pieces start from "I believe" or "I think" and stay blunt; "Yet," opens the turn.
- Idea notes: a # title, a concrete moment from his own life, a short list with bold labels, then one honest closing line.
- Emails end with a feedback ask, then "Thanks," or "Lg" and "Elias" on its own line.

## Projects and work
- Tabs: this app, inline autocomplete for writing. Runs in the browser for now; macOS planned.
- Gisela: photos of letters become sorted, searchable paperwork.
- Nova: a second brain for voice notes.
- Lio: an agent that uses his Mac for him.
- Shitcheck: checks viral claims against the research.

## Phrasing and vocabulary
- "To me personally"
- "One of the things"
- "I keep coming back to"

## Spellings
- Elias
- Tabs
- macOS
- AI
`;

export const DEMO_ENTRIES = [
  `# The category we missed

I believe that AI is changing how we work. It will reshape many industries.

But a category we missed is writing. It has already become essential for coding. Yet`,
  `# Small ideas I don't want to forget

Not everything has to be a company. Some of these are just things I'd like to exist:

- A **shared camera** for friends with random photo challenges, and AI that sorts the group's photos afterwards. Maybe even a real physical camera.
- An agent that cleans up all my **Spotify playlists**.
- A **random trip planner**: start point, time, budget, and it plans a surprise.
- Match photos of a **stolen bike** against resale listings.
- A marketplace for unwanted **train and event tickets**.
- `,
  `# Why I'm building Tabs

I liked the old Cursor autocomplete more than any chat window. You keep writing, grey text appears, you press **Tab** if it's right and ignore it if it's not. *You stay in control, not the model.*

So this is that, but for prose. A few things I care about:

- It has to be fast. If a suggestion takes two seconds it's already useless.
- It should learn how I write, which is what the context page is for.
- Switching between options should feel like flipping through ideas, not managing a tool.

If it works, writing an email should feel like talking to someone who finishes your sentences, but only when you want them to.`,
  `# Strava for everything

Strava works because you can *see* the work you put in. I want that for other things too.

## Locking in
Record a study or work session on your phone with AI watching, and track the sessions like runs. Streaks, totals, maybe friends.

## The gym
Log weights and reps, and let video analysis count the lifts so you don't have to.

## Food
A really light food log with a health score, so you can see patterns over weeks instead of judging every single meal.

The coach version ties it all together: set a goal, put the workouts in my calendar, plan groceries and meal prep around them. That one I would actually pay for.`,
  `# Talking to my Mac

Lio started as a weekend experiment. I wanted to say something like "find the invoice from last week and send it to my accountant" and just watch the computer do it. Screen, keyboard, mouse, all of it.

The prototype kind of worked. Slow, sometimes clumsy, but there were a few moments where it clicked through five steps on its own and it felt like magic.

The obvious next step is **background tasks**. I don't want to watch it work, I want to ask and come back when it's done.`,
  `# Gisela, Nova and the capture problem

Looking back, a lot of my projects are the same idea in different clothes. **Gisela** was paperwork: take a photo of a letter and it gets uploaded, sorted and becomes searchable. The upload to retrieval flow actually worked, which surprised me a bit.

**Nova** went further. A second brain where you just dump voice notes and text, and it turns them into summaries, tasks and reminders. What I never got right was continuity. It knew what I said today, but not what I was working on yesterday.

Things I'd want if I built it again:

- Calendar integration, so it knows what my day actually looks like
- Proactive follow-ups instead of waiting for me to ask
- A narrow version first: just *plan my day* and keep updating it as things move

The broader version is an information sorter for everything. Photos, notes, screenshots, whatever. But I've learned that the broad version is where projects go to die.`,
  `# WhatsApp is where the work already happens

I keep coming back to the same pattern. People don't want another app, they want the thing to happen where they already are. For most of the people I've built for, that's **WhatsApp**.

A short-term rental project was the first time I really saw it. Guests sent voice notes and photos of a broken boiler at midnight, and the agent had to figure out what was going on, open a ticket and only escalate when it really didn't know. The part I liked most: when a human solved something new, that fix could become a reusable skill after someone approved it.

The same shape keeps showing up:

- **Solar site visits.** Field staff send photos and voice notes, the tool checks them against a checklist, asks for what's missing and writes the report.
- **Booking agent.** Answer questions and turn the inquiry into an appointment without ever leaving the chat.
- **Voice orders for restaurants.** A server dictates, it becomes a structured ticket, someone checks it before it hits the kitchen.

Maybe the real product is the layer underneath all of them: *messy input in, structured action out*.`,
  `# Energy data is the internet before Google

Every time I look at energy projects I end up with fifteen tabs open. Grid operators, registries, zoning maps, PDFs from some ministry. The data exists, it's just scattered everywhere.

The first version I'd build is **site screening**: combine grid capacity, nearby projects, competition and land-use zoning, and rank which sites are worth a grid inquiry at all.

Then it gets bigger:

1. The same idea offshore, with constraints, candidate areas and connections on one map.
2. A search layer across all of it, so you can just ask a question instead of knowing which operator publishes what.

It honestly feels like the web before search engines. Everything is technically public and practically impossible to find.`,
  `# Shitcheck, looking back

Shitcheck was simple: take a viral claim and check it against the actual research, then publish the answer in a format people would share. It launched and got some early traction, which felt great for something we built so fast.

What I learned:

- People share **verdicts**, not nuance. The hard part is staying honest while still being shareable.
- Finding the right papers was the real bottleneck, not writing the summary.
- Trust comes from showing sources, not from sounding confident.

Which is why I keep thinking about a proper research search. Describe the papers you're looking for in plain language, find evidence for or against a claim, and see right away where something was published, if it was peer reviewed and where papers disagree.`,
  `# Things I want to build with my hands

Most of what I make lives on a screen. Some ideas that don't:

- A **portable offline AI computer**. Small, cheap, runs models without internet, and you can add batteries, sensors and displays. Like a Raspberry Pi, but built for local AI.
- **AI art payphones**. Pick up an old payphone, say something, and an AI answers. Half installation, half prank.
- A **camera weather predictor** that films the sky and the cloud movement and makes a local forecast from it.

None of these make sense as a business. That's kind of the point.`,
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
