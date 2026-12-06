// Server-only Supabase client. Uses the secret key, so it must never reach the browser —
// only import this from route handlers / server code.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { plainLine } from "./plain";

// Which tables to read and write: entries and writer_profile by default. A prefix lets one
// Supabase project hold two sets (e.g. SUPABASE_TABLE_PREFIX=private_ for private_entries
// and private_writer_profile), so a public demo and your own writing can live side by side.
const PREFIX = process.env.SUPABASE_TABLE_PREFIX ?? "";
export const ENTRIES_TABLE = `${PREFIX}entries`;
export const PROFILE_TABLE = `${PREFIX}writer_profile`;

/** The deployment is the shared public demo (DEMO_MODE=true): demo notice, nightly reset. */
export const DEMO_MODE = process.env.DEMO_MODE === "true";

let client: SupabaseClient | undefined;

export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL / SUPABASE_SECRET_KEY are not set — add them to .env.local");
  }
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export type Entry = {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
};

/** First line with text, without its markdown, trimmed to a reasonable length. */
export function titleFrom(content: string): string {
  const t = content.split("\n").map(plainLine).find(Boolean) ?? "";
  return t.length > 80 ? `${t.slice(0, 79)}…` : t;
}
