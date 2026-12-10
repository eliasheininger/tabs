import { connection } from "next/server";
import { readProfile, resetProfile, updateProfile, writeProfile } from "@/lib/profile";
import { demoReadOnly } from "@/lib/demoMode";
import { rateLimit, tooLarge } from "@/lib/ratelimit";

// Current profile as markdown.
export async function GET() {
  await connection(); // always read it at request time
  return new Response(await readProfile(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}

// Fold new writing + suggestion feedback into the profile.
export async function POST(request: Request) {
  const readOnly = demoReadOnly();
  if (readOnly) return readOnly;
  const limited = rateLimit(request, "profile");
  if (limited) return limited;
  const { text, accepted, dismissed } = await request.json();
  if (typeof text !== "string") {
    return Response.json({ error: "`text` must be a string" }, { status: 400 });
  }
  const strings = (v: unknown) =>
    Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(-30) : [];

  try {
    const profile = await updateProfile({ text, accepted: strings(accepted), dismissed: strings(dismissed) });
    console.log("[profile] updated");
    return Response.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[profile]", message);
    return Response.json({ error: message }, { status: 500 });
  }
}

// Save a hand-edited profile as-is. Clearing all the text deletes it.
export async function PUT(request: Request) {
  const readOnly = demoReadOnly();
  if (readOnly) return readOnly;
  const limited = rateLimit(request, "write");
  if (limited) return limited;
  const { markdown } = await request.json();
  if (typeof markdown !== "string") {
    return Response.json({ error: "`markdown` must be a string" }, { status: 400 });
  }
  const big = tooLarge(markdown, 20_000);
  if (big) return big;
  await (markdown.trim() ? writeProfile(markdown) : resetProfile());
  return new Response(null, { status: 204 });
}
