import { db, titleFrom } from "@/lib/supabase";

// List entries, newest first.
export async function GET() {
  const { data, error } = await db()
    .from("entries")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ entries: data });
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
