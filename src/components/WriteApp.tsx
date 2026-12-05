"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Editor from "@/components/Editor";
import Nav from "@/components/Nav";
import { PAGE } from "@/components/layout";

const SAVE_DEBOUNCE_MS = 800;


// Editor + autosave to Supabase. Without an entryId it starts a new entry and
// creates it on the first save (the URL then becomes /write/<id>).
export default function WriteApp({ entryId }: { entryId?: string }) {
  const [initial, setInitial] = useState<string | null>(entryId ? null : "");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const id = useRef(entryId);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const chain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!entryId) return;
    fetch(`/api/entries/${entryId}`)
      .then((r) => r.json())
      .then((d) => (d.entry ? setInitial(d.entry.content) : setLoadError(d.error ?? "Couldn't load this entry")))
      .catch(() => setLoadError("Couldn't load this entry"));
  }, [entryId]);

  // Saves run one after another, so the first save's create always finishes first.
  const save = useCallback(() => {
    clearTimeout(timer.current);
    const content = pending.current;
    if (content === null) return;
    pending.current = null;

    chain.current = chain.current.then(async () => {
      if (!id.current && !content.trim()) return; // don't create empty entries
      try {
        const body = JSON.stringify({ content });
        const keepalive = body.length < 60_000; // lets the last save finish when the tab closes
        const res = id.current
          ? await fetch(`/api/entries/${id.current}`, { method: "PATCH", body, keepalive })
          : await fetch("/api/entries", { method: "POST", body, keepalive });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? res.statusText);
        if (!id.current) {
          id.current = data.entry.id;
          window.history.replaceState(null, "", `/write/${data.entry.id}`);
        }
        setFailed(false);
      } catch (e) {
        console.warn("[save]", e);
        pending.current ??= content; // retry with the next change
        setFailed(true);
      }
    });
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

  return (
    <>
      <Nav failed={failed} onSave={save} />
      {/* The text box is only as tall as the text: clicking the empty page puts the cursor back. */}
      <main
        className={`${PAGE} cursor-text`}
        onMouseDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const ta = e.currentTarget.querySelector("textarea");
          if (!ta) return;
          e.preventDefault();
          ta.focus();
          ta.setSelectionRange(ta.value.length, ta.value.length);
        }}
      >
        {loadError ? (
          <p className="text-lg text-muted">{loadError}</p>
        ) : initial !== null ? (
          <Editor initialText={initial} onTextChange={onTextChange} />
        ) : null}
      </main>
    </>
  );
}
