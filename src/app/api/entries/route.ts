import { plainLine, plainText } from "@/lib/plain";
import { demoReadOnly } from "@/lib/demoMode";
import { MAX_ENTRY, rateLimit, tooLarge } from "@/lib/ratelimit";
import { db, ENTRIES_TABLE, titleFrom } from "@/lib/supabase";

// The text after the title line, as one plain paragraph (no markdown) for the list.
function previewFrom(content: string): string {
  const lines = content.split("\n");
  const first = lines.findIndex((l) => plainLine(l));
  const rest = plainText(lines.slice(first + 1).join("\n"));
  return rest.length > 240 ? `${rest.slice(0, 239)}…` : rest;
}

// List entries, newest first, each with a short preview.
export async function GET() {
  const { data, error } = await db()
    .from(ENTRIES_TABLE)
    .select("id, title, content, updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  // Titles come from the content, so older rows (saved with "# ") read cleanly too.
  const entries = data.map(({ content, ...e }) => ({
    ...e,
    title: titleFrom(content ?? ""),
    preview: previewFrom(content ?? ""),
  }));
  return Response.json({ entries });
}

// Create an entry.
export async function POST(request: Request) {
  const readOnly = demoReadOnly();
  if (readOnly) return readOnly;
  const limited = rateLimit(request, "write");
  if (limited) return limited;
  const { content } = await request.json();
  const text = typeof content === "string" ? content : "";
  const big = tooLarge(text, MAX_ENTRY);
  if (big) return big;
  const { data, error } = await db()
    .from(ENTRIES_TABLE)
    .insert({ content: text, title: titleFrom(text) })
    .select("id, title, updated_at")
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ entry: data }, { status: 201 });
}
