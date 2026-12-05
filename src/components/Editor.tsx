"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { TEXT, autosize } from "@/components/layout"; // shared by textarea + mirror so text wraps identically

const DEBOUNCE_MS = 300;
// Writer profile updates: after this much idle time, once enough has changed.
const PROFILE_IDLE_MS = 10_000;
const PROFILE_MIN_CHANGE = 250; // characters; each accept/dismiss counts as 50
const GHOST_OPACITY = 0.5;
// ↑/↓ is an endless wheel: it wraps, and more suggestions load in the background
// once you've seen most of them (up to this many per spot).
const MAX_SUGGESTIONS = 50;


export default function Editor({
  initialText = "",
  onTextChange,
}: {
  initialText?: string;
  /** Called with the full text after every edit (typing or accepting a suggestion). */
  onTextChange?: (text: string) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inflight = useRef<AbortController>(undefined);
  const more = useRef<AbortController>(undefined); // background "load more" request
  const exhausted = useRef(false); // the model has nothing new for this spot
  const seen = useRef(new Set<number>()); // indexes shown at this spot

  const [text, setText] = useState(initialText);
  const [anchor, setAnchor] = useState(0); // caret position suggestions belong to
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Writer profile: what we've already sent, plus suggestion feedback since then.
  const profileTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const profiledText = useRef(initialText); // an opened entry is already known
  const feedback = useRef({ accepted: [] as string[], dismissed: [] as string[] });

  const onTextChangeRef = useRef(onTextChange);
  useEffect(() => {
    onTextChangeRef.current = onTextChange;
  });

  const syncProfile = useCallback(async () => {
    const text = ref.current?.value ?? "";
    const { accepted, dismissed } = feedback.current;
    const change =
      Math.abs(text.length - profiledText.current.length) + 50 * (accepted.length + dismissed.length);
    if (!text.trim() || change < PROFILE_MIN_CHANGE) return;
    clearTimeout(profileTimer.current);

    // Hand the pending feedback to this request; new feedback collects separately.
    feedback.current = { accepted: [], dismissed: [] };
    profiledText.current = text;
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, accepted, dismissed }),
        keepalive: true, // survives the tab closing
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? res.statusText);
    } catch (e) {
      // Put the feedback back so the next sync retries it.
      feedback.current.accepted.unshift(...accepted);
      feedback.current.dismissed.unshift(...dismissed);
      console.warn("[profile]", e);
    }
  }, []);

  // Also sync when the user leaves the tab.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && syncProfile();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [syncProfile]);

  // Grow the textarea with its content so the page scrolls, not the textarea.
  useLayoutEffect(() => {
    if (ref.current) autosize(ref.current);
  }, [text]);

  const clear = useCallback(() => {
    clearTimeout(timer.current);
    inflight.current?.abort();
    more.current?.abort();
    more.current = undefined;
    exhausted.current = false;
    seen.current = new Set([0]);
    setSuggestions([]);
    setSelected(0);
  }, []);

  const fetchSuggestions = useCallback(async () => {
    const ta = ref.current;
    if (!ta || ta.selectionStart !== ta.selectionEnd) return;

    const pos = ta.selectionStart;
    const before = ta.value.slice(0, pos);
    const after = ta.value.slice(pos);
    // Only suggest at the end of the document (ghost text would cover text below otherwise).
    if (!before.trim() || after.trim()) return;

    const controller = new AbortController();
    inflight.current = controller;
    try {
      const list = await requestSuggestions({ before, after }, controller.signal);
      // Drop stale results if the user kept typing or moved the caret.
      if (ta.value !== before + after || ta.selectionStart !== pos) return;
      setError(null);
      setAnchor(pos);
      setSelected(0);
      setSuggestions(list);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  // Append new suggestions for the same spot, avoiding the ones already shown.
  const loadMore = useCallback(async () => {
    const ta = ref.current;
    if (!ta || more.current || exhausted.current || suggestions.length >= MAX_SUGGESTIONS) return;
    const before = ta.value.slice(0, anchor);
    const after = ta.value.slice(anchor);
    const controller = new AbortController();
    more.current = controller;
    try {
      const list = await requestSuggestions({ before, after, exclude: suggestions }, controller.signal);
      if (controller.signal.aborted) return;
      setSuggestions((prev) => {
        const fresh = list.filter((s) => !prev.includes(s));
        if (!fresh.length) exhausted.current = true;
        return [...prev, ...fresh];
      });
    } catch (e) {
      if (!controller.signal.aborted) console.warn("[suggest] load more", e);
    } finally {
      if (more.current === controller) more.current = undefined;
    }
  }, [anchor, suggestions]);

  const schedule = useCallback(() => {
    clear();
    timer.current = setTimeout(fetchSuggestions, DEBOUNCE_MS);
  }, [clear, fetchSuggestions]);

  const accept = useCallback(
    (index: number) => {
      const ta = ref.current;
      const suggestion = suggestions[index];
      if (!ta || !suggestion) return;
      const next = text.slice(0, anchor) + suggestion + text.slice(anchor);
      const caret = anchor + suggestion.length;
      setText(next);
      onTextChangeRef.current?.(next);
      feedback.current.accepted.push(suggestion);
      clear();
      requestAnimationFrame(() => {
        ta.setSelectionRange(caret, caret);
        schedule();
      });
    },
    [anchor, clear, schedule, suggestions, text],
  );

  // Wraps both ways (↑ on the first goes to the last). Once all but one have been
  // shown, the next batch loads so the wheel never runs out.
  function move(delta: number) {
    const n = suggestions.length;
    const next = (((selected + delta) % n) + n) % n;
    setSelected(next);
    seen.current.add(next);
    if (seen.current.size >= n - 1) loadMore();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Tab") {
      e.preventDefault(); // never lose focus to Tab in a writing app
      if (suggestions.length) accept(selected);
      return;
    }
    if (!suggestions.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      move(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(-1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      feedback.current.dismissed.push(suggestions[selected]);
      clear();
    }
  }

  const visible = suggestions.length > 0;

  return (
    <div className="relative w-full">
      <textarea
        ref={ref}
        value={text}
        autoFocus
        spellCheck={false}
        rows={1}
        placeholder="Start writing…"
        onChange={(e) => {
          setText(e.target.value);
          onTextChangeRef.current?.(e.target.value);
          schedule();
          clearTimeout(profileTimer.current);
          profileTimer.current = setTimeout(() => syncProfile(), PROFILE_IDLE_MS);
        }}
        onKeyDown={onKeyDown}
        onSelect={(e) => {
          const ta = e.currentTarget;
          if (visible && (ta.selectionStart !== anchor || ta.selectionEnd !== anchor)) clear();
        }}
        className={`${TEXT} relative block min-h-[50vh] resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted`}
      />

      {/* Mirror of the text up to the caret, followed by the selected suggestion as
          inline ghost text — it wraps exactly like the real text. */}
      <div aria-hidden className={`${TEXT} pointer-events-none absolute inset-0 text-transparent`}>
        {text.slice(0, anchor)}
        {visible && (
          <>
            <span className="text-foreground" style={{ opacity: GHOST_OPACITY }}>
              {suggestions[selected]}
            </span>
            <KeyHints />
          </>
        )}
      </div>

      {error && (
        <p className="fixed bottom-4 left-4 max-w-md truncate text-xs text-muted" title={error}>
          {error}
        </p>
      )}
    </div>
  );
}

function KeyHints() {
  return (
    <div className="mt-3 flex items-center gap-2 whitespace-normal">
      <KbdGroup>
        <Kbd>↑</Kbd>
        <Kbd>↓</Kbd>
      </KbdGroup>
      <Kbd>Tab</Kbd>
      <Kbd>Esc</Kbd>
    </div>
  );
}

async function requestSuggestions(
  body: { before: string; after: string; exclude?: string[] },
  signal: AbortSignal,
): Promise<string[]> {
  const res = await fetch("/api/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? res.statusText);
  return data.suggestions ?? [];
}
