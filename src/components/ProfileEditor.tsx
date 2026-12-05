"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import CopyButton from "@/components/CopyButton";
import Nav from "@/components/Nav";
import { PAGE, TEXT, autosize } from "@/components/layout";

const SAVE_DEBOUNCE_MS = 600;

// The writer profile as raw, editable markdown. Edits autosave (clearing it all
// deletes the profile); the model keeps rewriting it in the background as you write.
export default function ProfileEditor() {
  const ref = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [markdown, setMarkdown] = useState<string | null>(null);
  const latest = useRef<string | null>(null); // unsaved edit, if any
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Don't show an error page as if it were the profile (saving over it would wipe it).
    fetch("/api/profile")
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.statusText))))
      .then(setMarkdown)
      .catch((e) => console.warn("[profile] load", e));
  }, []);

  useLayoutEffect(() => {
    if (ref.current) autosize(ref.current);
  }, [markdown]);

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const value = latest.current;
    if (value === null) return;
    latest.current = null;
    const res = await fetch("/api/profile", { method: "PUT", body: JSON.stringify({ markdown: value }) }).catch(() => null);
    if (res?.ok) return setFailed(false);
    latest.current ??= value; // keep it for the retry
    setFailed(true);
  }, []);

  function edit(value: string) {
    setMarkdown(value);
    latest.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_DEBOUNCE_MS);
  }

  return (
    <>
      <Nav failed={failed} onSave={save} />
      <main className={PAGE}>
        {markdown !== null && (
          <div className="mb-6">
            <CopyButton getText={() => markdown} />
          </div>
        )}
        {markdown !== null && (
          <textarea
            ref={ref}
            value={markdown}
            onChange={(e) => edit(e.target.value)}
            spellCheck={false}
            rows={1}
            placeholder="Nothing yet. It builds itself as you write."
            className={`${TEXT} block min-h-[40vh] resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted`}
          />
        )}
      </main>
    </>
  );
}
