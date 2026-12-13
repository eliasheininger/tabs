import { readProfileCached } from "@/lib/profile";
import { rateLimit } from "@/lib/ratelimit";
import { suggest } from "@/lib/suggest";

export async function POST(request: Request) {
  const limited = rateLimit(request, "suggest");
  if (limited) return limited;
  const { before, after, exclude } = await request.json();
  if (typeof before !== "string") {
    return Response.json({ error: "`before` must be a string" }, { status: 400 });
  }

  try {
    const suggestions = await suggest({
      before,
      after: typeof after === "string" ? after : "",
      profile: await readProfileCached().catch(() => ""), // suggestions still work without it
      // Keep the prompt small (latency): only the most recent skipped ones.
      exclude: Array.isArray(exclude) ? exclude.filter((e) => typeof e === "string").slice(-15) : [],
      signal: request.signal,
    });
    return Response.json({ suggestions });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[suggest]", message);
    return Response.json({ error: message }, { status: 500 });
  }
}
