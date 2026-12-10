// The deployment is the shared public demo (DEMO_MODE=true): the owner's own notes, read-only.
// Visitors can read everything and type to try suggestions, but nothing is saved.
// next.config.ts inlines DEMO_MODE at build time, so this works in the browser too.
export const DEMO_MODE = process.env.DEMO_MODE === "true";

/** The answer to any write on the demo: it's read-only. Null when writes are allowed. */
export function demoReadOnly(): Response | null {
  return DEMO_MODE ? Response.json({ error: "The demo is read-only." }, { status: 403 }) : null;
}
