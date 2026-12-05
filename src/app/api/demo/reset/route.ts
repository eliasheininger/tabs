import { connection } from "next/server";
import { resetDemo } from "@/lib/demo";

// Nightly reset of the public demo (Vercel cron, see vercel.json). Vercel sends
// `Authorization: Bearer $CRON_SECRET`; without that secret set, nobody can call it.
export async function GET(request: Request) {
  await connection(); // never prerender: this runs on request only
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    await resetDemo();
    return Response.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[demo reset]", message);
    return Response.json({ error: message }, { status: 500 });
  }
}
