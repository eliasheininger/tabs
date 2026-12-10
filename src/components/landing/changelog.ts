// What's new, newest first. Shown on /changelog.
//
// Updated by hand, in the PR that makes the change (the PR template asks):
// - Only what someone using Tabs would notice. Refactors, fixes to the demo's data,
//   tooling and other housekeeping stay out.
// - One release per day something shipped. Add a line to today's release, or start a new
//   one at the top with a short title for the day.
// - Written for readers, not for the repo: what changed for someone writing, in a sentence
//   or two, plain words, no file names.
export type Release = { date: string; title: string; changes: string[] };

export const CHANGELOG: Release[] = [
  {
    date: "2026-12-10",
    title: "Suggestions that sound like you",
    changes: [
      "A new way of predicting what comes next, modelled on how Codex suggests your next message: it reads the whole text, works out what the sentence is setting up, and prefers your own words over stock phrases.",
      "Runs on Qwen3.8-27B, an open-weights model, on Cerebras with thinking turned off. The wording is plainer and a suggestion still lands in about half a second.",
      "Suggestions are four to seven words now, instead of one or two, so a single Tab takes you further.",
      "The demo now runs on my own notes and drafts. It's read-only: write anything to try it, nothing is saved.",
      "A changelog (this page), and links to the source code and licence at the bottom of the site.",
    ],
  },
  {
    date: "2026-12-06",
    title: "Phones, and going open source",
    changes: [
      "Works on phones: tap the grey text to accept it, or use the ↑ ↓ Accept Decline keys under the suggestion.",
      "Renamed to Tabs.",
      "Open source under AGPL-3.0, with a guide to run your own copy.",
      "Rate limits on the public site, and analytics that never see your writing.",
    ],
  },
  {
    date: "2026-12-05",
    title: "First version",
    changes: [
      "Grey suggestions appear right after your cursor as you write. Tab accepts, ↑ and ↓ show more, Esc dismisses.",
      "Context: a writer profile that learns from what you write, accept and dismiss. You can read and edit it.",
      "Markdown with live preview, entries that save themselves, and light and dark mode.",
    ],
  },
];
