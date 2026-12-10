"use client";

import { Copy, ExternalLink, MoreHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EntriesSkeleton } from "@/components/Loading";
import { ICON_BUTTON, PAGE } from "@/components/layout";
import { track } from "@/lib/analytics";
import { copyText } from "@/lib/clipboard";
import { DEMO_MODE } from "@/lib/demoMode";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "@/components/ui/menu";

type EntrySummary = { id: string; title: string; preview: string };

async function entryText(id: string): Promise<string> {
  const d = await fetch(`/api/entries/${id}`).then((r) => r.json());
  if (typeof d.entry?.content !== "string") throw new Error(d.error ?? "Couldn't load entry");
  return d.entry.content;
}

export default function EntriesList() {
  const router = useRouter();
  const [entries, setEntries] = useState<EntrySummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The list fits on screen without the fade padding: drop it so the page doesn't scroll.
  // Only on wide screens: below lg the nav sits in that top padding and needs it.
  const list = useRef<HTMLUListElement>(null);
  const [fits, setFits] = useState(false);

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const check = () => setFits(el.getBoundingClientRect().height <= window.innerHeight);
    const observer = new ResizeObserver(check);
    observer.observe(el);
    window.addEventListener("resize", check);
    check();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
    };
  }, []);
  // Full text per entry, loaded when its menu opens so Copy is instant.
  const texts = useRef(new Map<string, Promise<string>>());

  function load(id: string) {
    if (!texts.current.has(id)) texts.current.set(id, entryText(id).catch((e) => (texts.current.delete(id), Promise.reject(e))));
    return texts.current.get(id)!;
  }

  async function copy(id: string) {
    const ok = await load(id).then(copyText).catch(() => false);
    if (!ok) console.warn("[copy] failed");
    else track("entry_copied");
  }

  useEffect(() => {
    fetch("/api/entries")
      .then((r) => r.json())
      .then((d) => (d.entries ? setEntries(d.entries) : setError(d.error ?? "Couldn't load entries")))
      .catch(() => setError("Couldn't load entries"));
  }, []);

  async function remove(id: string) {
    if (!window.confirm("Delete this entry? This can't be undone.")) return;
    const res = await fetch(`/api/entries/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setEntries((list) => list?.filter((e) => e.id !== id) ?? null);
    track("entry_deleted");
  }

  return (
    <>
      <main className={`${PAGE} text-lg leading-7 ${fits ? "lg:py-0!" : ""}`}>
        {error && <p className="text-muted">{error}</p>}
        {entries?.length === 0 && <p className="text-muted">Nothing saved yet. Everything you write is saved automatically.</p>}
        {!entries && !error && <EntriesSkeleton />}

        <ul ref={list} className="flex flex-col gap-8">
          {entries?.map((entry) => (
            <li key={entry.id} className="group flex items-start gap-4">
              {/* Title, then the rest of the entry as a muted two-line preview. */}
              <Link href={`/write/${entry.id}`} className="min-w-0 flex-1 transition-opacity hover:opacity-70">
                <span className="block truncate">
                  {entry.title || <span className="text-muted">Untitled</span>}
                </span>
                {entry.preview && <span className="line-clamp-2 text-muted">{entry.preview}</span>}
              </Link>
              <Menu onOpenChange={(open) => open && load(entry.id).catch(() => {})}>
                <MenuTrigger
                  aria-label="Entry options"
                  className={`${ICON_BUTTON} opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 data-popup-open:bg-foreground/[0.06] data-popup-open:text-foreground data-popup-open:opacity-100`}
                >
                  <MoreHorizontal className="size-4" />
                </MenuTrigger>
                <MenuPopup align="end">
                  <MenuItem onClick={() => router.push(`/write/${entry.id}`)}>
                    <ExternalLink />
                    Open
                  </MenuItem>
                  <MenuItem onClick={() => copy(entry.id)}>
                    <Copy />
                    Copy
                  </MenuItem>
                  {/* The public demo is read-only. */}
                  {!DEMO_MODE && (
                    <>
                      <MenuSeparator />
                      <MenuItem variant="destructive" onClick={() => remove(entry.id)}>
                        <Trash2 />
                        Delete
                      </MenuItem>
                    </>
                  )}
                </MenuPopup>
              </Menu>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
