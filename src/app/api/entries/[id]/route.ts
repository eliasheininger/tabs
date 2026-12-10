import { demoReadOnly } from "@/lib/demoMode";
import { MAX_ENTRY, rateLimit, tooLarge } from "@/lib/ratelimit";
import { db, ENTRIES_TABLE, titleFrom } from "@/lib/supabase";

export async function GET(_request: Request, ctx: RouteContext<"/api/entries/[id]">) {
  const { id } = await ctx.params;
  const { data, error } = await db().from(ENTRIES_TABLE).select("*").eq("id", id).maybeSingle();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data) return Response.json({ error: "Entry not found" }, { status: 404 });
  return Response.json({ entry: data });
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/entries/[id]">) {
  const readOnly = demoReadOnly();
  if (readOnly) return readOnly;
  const limited = rateLimit(request, "write");
  if (limited) return limited;
  const { id } = await ctx.params;
  const { content } = await request.json();
  if (typeof content !== "string") {
    return Response.json({ error: "`content` must be a string" }, { status: 400 });
  }
  const big = tooLarge(content, MAX_ENTRY);
  if (big) return big;
  const { data, error } = await db()
    .from(ENTRIES_TABLE)
    .update({ content, title: titleFrom(content) })
    .eq("id", id)
    .select("id, title, updated_at")
    .single();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ entry: data });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/entries/[id]">) {
  const readOnly = demoReadOnly();
  if (readOnly) return readOnly;
  const limited = rateLimit(request, "write");
  if (limited) return limited;
  const { id } = await ctx.params;
  const { error } = await db().from(ENTRIES_TABLE).delete().eq("id", id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return new Response(null, { status: 204 });
}
