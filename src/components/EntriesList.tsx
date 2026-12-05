"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Nav from "@/components/Nav";
import { PAGE } from "@/components/layout";

type EntrySummary = { id: string; title: string };

export default function EntriesList() {
  const [entries, setEntries] = useState<EntrySummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/entries")
      .then((r) => r.json())
      .then((d) => (d.entries ? setEntries(d.entries) : setError(d.error ?? "Couldn't load entries")))
      .catch(() => setError("Couldn't load entries"));
  }, []);

  async function remove(id: string) {
    if (!window.confirm("Delete this entry? This can't be undone.")) return;
    const res = await fetch(`/api/entries/${id}`, { method: "DELETE" });
    if (res.ok) setEntries((list) => list?.filter((e) => e.id !== id) ?? null);
  }

  return (
    <>
      <Nav />
      <main className={`${PAGE} text-lg leading-7`}>
        {error && <p className="text-muted">{error}</p>}
        {entries?.length === 0 && <p className="text-muted">Nothing saved yet. Everything you write is saved automatically.</p>}

        <ul className="flex flex-col gap-3">
          {entries?.map((entry) => (
            <li key={entry.id} className="group flex items-baseline gap-4">
              <Link href={`/write/${entry.id}`} className="min-w-0 flex-1 truncate transition-colors hover:text-muted">
                {entry.title || <span className="text-muted">Untitled</span>}
              </Link>
              <button
                type="button"
                onClick={() => remove(entry.id)}
                className="shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
