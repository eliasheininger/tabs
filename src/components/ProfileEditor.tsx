"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Nav from "@/components/Nav";
import { EDITOR, PAGE } from "@/components/layout";
import { useMarkdownEditor } from "@/components/markdown";

const SAVE_DEBOUNCE_MS = 600;

// The writer profile ("Context") as live-preview markdown. Edits autosave (clearing
// it all deletes the profile); the model keeps rewriting it in the background as you write.
export default function ProfileEditor() {
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // Don't show an error page as if it were the profile (saving over it would wipe it).
    fetch("/api/profile")
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(r.statusText))))
      .then(setMarkdown)
      .catch((e) => console.warn("[profile] load", e));
  }, []);

  return (
    <>
      <Nav failed={failed} onSave={() => window.dispatchEvent(new Event("context:save"))} />
      <main className={PAGE}>
        {markdown !== null && <ContextText initial={markdown} onFailedChange={setFailed} />}
      </main>
    </>
  );
}

function ContextText({ initial, onFailedChange }: { initial: string; onFailedChange: (failed: boolean) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef<string | null>(null); // unsaved edit, if any

  const save = useCallback(async () => {
    clearTimeout(timer.current);
    const value = latest.current;
    if (value === null) return;
    latest.current = null;
    const res = await fetch("/api/profile", { method: "PUT", body: JSON.stringify({ markdown: value }) }).catch(() => null);
    if (res?.ok) return onFailedChange(false);
    latest.current ??= value; // keep it for the retry
    onFailedChange(true);
  }, [onFailedChange]);

  // ⌘ S from the nav.
  useEffect(() => {
    window.addEventListener("context:save", save);
    return () => window.removeEventListener("context:save", save);
  }, [save]);

  const { parent } = useMarkdownEditor({
    initial,
    placeholder: "Nothing yet. It builds itself as you write.",
    onUpdate: (u) => {
      if (!u.docChanged) return;
      latest.current = u.state.doc.toString();
      clearTimeout(timer.current);
      timer.current = setTimeout(save, SAVE_DEBOUNCE_MS);
    },
  });

  return <div ref={parent} className={EDITOR} />;
}
