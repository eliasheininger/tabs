import { db, titleFrom } from "@/lib/supabase";

// The text after the title line, flattened to one paragraph for the list.
function previewFrom(content: string): string {
  const lines = content.split("\n");
  const first = lines.findIndex((l) => l.trim());
  const rest = lines.slice(first + 1).join(" ").replace(/\s+/g, " ").trim();
  return rest.length > 240 ? `${rest.slice(0, 239)}…` : rest;
}

// List entries, newest first, each with a short preview.
export async function GET() {
  const { data, error } = await db()
    .from("entries")
    .select("id, title, content, updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const entries = data.map(({ content, ...e }) => ({ ...e, preview: previewFrom(content ?? "") }));
  return Response.json({ entries });
}

// Create an entry.
export async function POST(request: Request) {
  const { content } = await request.json();
  const text = typeof content === "string" ? content : "";
  const { data, error } = await db()
    .from("entries")
    .insert({ content: text, title: titleFrom(text) })
    .select("id, title, updated_at")
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ entry: data }, { status: 201 });
}
