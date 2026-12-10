"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Editor from "@/components/Editor";
import { TextSkeleton } from "@/components/Loading";
import { useNav } from "@/components/navState";
import { PAGE } from "@/components/layout";
import { focusEnd } from "@/components/markdown";
import { track } from "@/lib/analytics";
import { DEMO_MODE } from "@/lib/demoMode";

const SAVE_DEBOUNCE_MS = 800;


// Editor + autosave to Supabase. Without an entryId it starts a new entry and
// creates it on the first save (the URL then becomes /write/<id>). "New Entry" saves
// the open entry and starts a blank one in place.
export default function WriteApp({ entryId }: { entryId?: string }) {
  const [initial, setInitial] = useState<string | null>(entryId ? null : "");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState(0); // bumps on "New Entry" to remount a blank editor

  // The entry being written. Each save holds on to its own entry, so a save still
  // running after "New Entry" finishes the old one instead of the blank one.
  const entry = useRef<{ id?: string }>({ id: entryId });
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!entryId) return;
    const loading = entry.current;
    const still = () => entry.current === loading; // not replaced by "New Entry" meanwhile
    fetch(`/api/entries/${entryId}`)
      .then((r) => r.json())
      .then((d) => still() && (d.entry ? setInitial(d.entry.content) : setLoadError(d.error ?? "Couldn't load this entry")))
      .catch(() => still() && setLoadError("Couldn't load this entry"));
  }, [entryId]);

  // Saves run one after another, so the first save's create always finishes first.
  const save = useCallback(() => {
    clearTimeout(timer.current);
    const content = pending.current;
    if (content === null) return;
    pending.current = null;
    if (DEMO_MODE) return; // the public demo is read-only: write freely, nothing is kept
    const target = entry.current;

    const attempt = async (tries: number): Promise<void> => {
      if (!target.id && !content.trim()) return; // don't create empty entries
      const current = () => target === entry.current;
      try {
        const body = JSON.stringify({ content });
        const keepalive = body.length < 60_000; // lets the last save finish when the tab closes
        const res = target.id
          ? await fetch(`/api/entries/${target.id}`, { method: "PATCH", body, keepalive })
          : await fetch("/api/entries", { method: "POST", body, keepalive });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? res.statusText);
        if (!target.id) {
          target.id = data.entry.id;
          track("entry_created");
          if (current()) window.history.replaceState(null, "", `/write/${data.entry.id}`);
        }
        if (current()) setFailed(false);
      } catch (e) {
        console.warn("[save]", e);
        if (current()) {
          pending.current ??= content; // retry with the next change
          setFailed(true);
        } else if (tries > 0) {
          // A left-behind entry gets no "next change": retry it here.
          await new Promise((r) => setTimeout(r, 2000));
          return attempt(tries - 1);
        }
      }
    };
    chain.current = chain.current.then(() => attempt(3));
  }, []);

  const onTextChange = useCallback(
    (value: string) => {
      pending.current = value;
      clearTimeout(timer.current);
      timer.current = setTimeout(save, SAVE_DEBOUNCE_MS);
    },
    [save],
  );

  // Flush when the tab is hidden or closed.
  useEffect(() => {
    const flush = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [save]);

  // Save what's open (it's in Entries from now on) and start over on a blank page.
  const newEntry = useCallback(() => {
    save();
    entry.current = {};
    pending.current = null;
    setInitial("");
    setLoadError(null);
    setFailed(false);
    setDraft((n) => n + 1);
    // Replace, not push: going back to the old URL would keep showing this blank page.
    if (window.location.pathname !== "/write") window.history.replaceState(null, "", "/write");
  }, [save]);

  useNav({ failed, onSave: save, onNewEntry: newEntry });

  return (
    <>
      {/* The text box is only as tall as the text: clicking the empty page puts the cursor back. */}
      <main
        className={`${PAGE} cursor-text`}
        onMouseDown={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          focusEnd(e.currentTarget);
        }}
      >
        {loadError ? (
          <p className="text-lg text-muted">{loadError}</p>
        ) : initial !== null ? (
          <Editor key={draft} initialText={initial} onTextChange={onTextChange} />
        ) : (
          <TextSkeleton />
        )}
      </main>
    </>
  );
}
