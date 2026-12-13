// Per-IP rate limits for the API, so nobody can spam the model (or the database) through
// a copy you put online. Counters live in memory: zero added latency on the suggestion path,
// but each server instance counts on its own, so the real ceiling is a few times these
// numbers. The hard cap on spend is the OpenRouter key's own credit limit.

type Rule = { limit: number; windowMs: number };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Generous for one person writing fast; far below what a script would send.
export const LIMITS = {
  // A request per typing pause, plus "load more" while cycling with ↑/↓.
  suggest: [
    { limit: 60, windowMs: MINUTE },
    { limit: 1500, windowMs: 24 * HOUR },
  ],
  // The profile rewrite uses the bigger model: a sync every ~250 typed characters.
  profile: [
    { limit: 6, windowMs: 10 * MINUTE },
    { limit: 40, windowMs: 24 * HOUR },
  ],
  // Autosave, entry edits and deletes, hand edits of the Context text.
  write: [
    { limit: 120, windowMs: MINUTE },
    { limit: 5000, windowMs: 24 * HOUR },
  ],
} satisfies Record<string, Rule[]>;

const counts = new Map<string, { count: number; resetAt: number }>();

function clientIp(request: Request): string {
  // Vercel sets this to the real client address (first in the list).
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

/** Counts this request; returns a 429 response if it's over any limit, else null. */
export function rateLimit(request: Request, name: keyof typeof LIMITS): Response | null {
  const now = Date.now();
  if (counts.size > 50_000) for (const [k, v] of counts) if (v.resetAt <= now) counts.delete(k);

  const ip = clientIp(request);
  let retryAfter = 0;
  for (const { limit, windowMs } of LIMITS[name]) {
    const key = `${name}:${windowMs}:${ip}`;
    let entry = counts.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      counts.set(key, entry);
    }
    entry.count++;
    if (entry.count > limit) retryAfter = Math.max(retryAfter, Math.ceil((entry.resetAt - now) / 1000));
  }
  if (!retryAfter) return null;
  return Response.json(
    { error: "Too many requests. Take a breather and try again in a bit." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

/** Longest entry we store (about 30 pages of prose). */
export const MAX_ENTRY = 200_000;

/** Rejects request bodies over `max` characters (entries and the Context text). */
export function tooLarge(text: string, max: number): Response | null {
  return text.length > max ? Response.json({ error: "That's too long to save here." }, { status: 413 }) : null;
}
