"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TextSkeleton } from "@/components/Loading";
import { useNav } from "@/components/navState";
import { EDITOR, PAGE } from "@/components/layout";
import { useMarkdownEditor } from "@/components/markdown";
import { track } from "@/lib/analytics";
import { DEMO_MODE } from "@/lib/demoMode";

const SAVE_DEBOUNCE_MS = 600;
// ⌘ S from the nav: the editor below listens for this.
const saveContext = () => window.dispatchEvent(new Event("context:save"));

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

  useNav({ failed, onSave: saveContext });

  return (
    <main className={PAGE}>
      {markdown !== null ? <ContextText initial={markdown} onFailedChange={setFailed} /> : <TextSkeleton heading />}
    </main>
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
    if (res?.ok) {
      track(value.trim() ? "context_edited" : "context_cleared");
      return onFailedChange(false);
    }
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
    readOnly: DEMO_MODE, // the public demo's Context can be read, not changed
    onUpdate: (u) => {
      if (!u.docChanged) return;
      latest.current = u.state.doc.toString();
      clearTimeout(timer.current);
      timer.current = setTimeout(save, SAVE_DEBOUNCE_MS);
    },
  });

  return <div ref={parent} className={EDITOR} />;
}
