"use client";

import { Prec, StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, type ViewUpdate, WidgetType, keymap } from "@codemirror/view";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { EDITOR } from "@/components/layout";
import { useMarkdownEditor } from "@/components/markdown";
import TouchKeys, { useTouch } from "@/components/TouchBar";
import { track } from "@/lib/analytics";
import { DEMO_MODE } from "@/lib/demoMode";

const DEBOUNCE_MS = 200; // pause before asking; in-flight requests are cancelled as you type
// Writer profile updates: after this much idle time, once enough has changed.
const PROFILE_IDLE_MS = 10_000;
const PROFILE_MIN_CHANGE = 250; // characters; each accept/dismiss counts as 50
const GHOST_OPACITY = 0.5;
// ↑/↓ is an endless wheel: it wraps, and more suggestions load in the background
// once you've seen most of them (up to this many per spot).
const MAX_SUGGESTIONS = 50;
// Accepted text fades from ghost grey up to full black over this long (see .accept-ink).
const ACCEPT_FADE_MS = 550;

// How a suggestion was taken or dropped, for analytics.
type Via = "key" | "tap" | "button";
type Keys = { tab: (via?: Via) => boolean; move: (delta: number) => boolean; escape: (via?: Via) => boolean };

type Ghost = { pos: number; text: string; dir: "up" | "down" | null; key: string };

// The selected suggestion, drawn as grey inline text right after the cursor. A new
// key means a new element, so its fade/slide animation (globals.css) plays again.
class GhostWidget extends WidgetType {
  ghost: Ghost;
  constructor(ghost: Ghost) {
    super();
    this.ghost = ghost;
  }
  eq(other: GhostWidget) {
    return other.ghost.key === this.ghost.key;
  }
  toDOM() {
    const el = document.createElement("span");
    el.className = "ghost-in cm-ghost";
    if (this.ghost.dir) el.dataset.dir = this.ghost.dir;
    el.style.opacity = String(GHOST_OPACITY);
    el.textContent = this.ghost.text;
    // Tapping the grey text accepts it (phones have no Tab). Keep the editor focused.
    el.addEventListener("mousedown", (e) => e.preventDefault());
    el.addEventListener("click", () => el.dispatchEvent(new Event(ACCEPT_EVENT, { bubbles: true })));
    return el;
  }
  // The editor leaves events on the ghost alone; the listeners above handle them.
  ignoreEvent() {
    return true;
  }
}
const ACCEPT_EVENT = "ghost:accept";

const setGhost = StateEffect.define<Ghost | null>();
// It disappears by itself as soon as the text changes or the cursor leaves its spot.
const ghostField = StateField.define<Ghost | null>({
  create: () => null,
  update(ghost, tr) {
    for (const e of tr.effects) if (e.is(setGhost)) return e.value;
    if (!ghost) return ghost;
    if (tr.docChanged) return null;
    const sel = tr.newSelection.main;
    if (tr.selection && (!sel.empty || sel.head !== ghost.pos)) return null;
    return ghost;
  },
  provide: (f) =>
    EditorView.decorations.from(f, (g) =>
      g ? Decoration.set([Decoration.widget({ widget: new GhostWidget(g), side: 1 }).range(g.pos)]) : Decoration.none,
    ),
});

// Just-accepted text: marked for a moment so it fades from ghost grey to black.
const setFlash = StateEffect.define<{ from: number; to: number } | null>();
const flashMark = Decoration.mark({ class: "accept-ink" });
const flashField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decos, tr) {
    decos = decos.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setFlash)) decos = e.value ? Decoration.set([flashMark.range(e.value.from, e.value.to)]) : Decoration.none;
    }
    return decos;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export default function Editor({
  initialText = "",
  onTextChange,
}: {
  initialText?: string;
  /** Called with the full text after every edit (typing or accepting a suggestion). */
  onTextChange?: (text: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const hints = useRef<HTMLDivElement>(null);
  const lastTop = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inflight = useRef<AbortController>(undefined);
  const more = useRef<AbortController>(undefined); // background "load more" request
  const exhausted = useRef(false); // the model has nothing new for this spot
  const seen = useRef(new Set<number>()); // indexes shown at this spot

  const [text, setText] = useState(initialText);
  const [anchor, setAnchor] = useState(0); // caret position suggestions belong to
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selected, setSelected] = useState(0);
  // Which way the last switch went: the next suggestion slides in from below (↓) or above (↑).
  const [dir, setDir] = useState<"up" | "down" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Writer profile: what we've already sent, plus suggestion feedback since then.
  const profileTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const profiledText = useRef(initialText); // an opened entry is already known
  const feedback = useRef({ accepted: [] as string[], dismissed: [] as string[] });

  const onTextChangeRef = useRef(onTextChange);
  useEffect(() => {
    onTextChangeRef.current = onTextChange;
  });

  // Tab / ↑ / ↓ / Esc go to the latest handlers (set after every render, below).
  const keys = useRef<Keys>({ tab: () => true, move: () => false, escape: () => false });

  // While a suggestion shows, the box keeps its height without it: the ghost text spills
  // below instead of re-centering the page every time a suggestion comes and goes.
  const unlockHeight = useCallback(() => {
    if (box.current) box.current.style.height = "";
  }, []);

  const { parent, viewRef } = useMarkdownEditor({
    initial: initialText,
    placeholder: "Start writing…",
    autoFocus: true,
    extensions: () => [
      ghostField,
      flashField,
      Prec.highest(
        keymap.of([
          { key: "Tab", run: () => keys.current.tab() },
          { key: "ArrowDown", run: () => keys.current.move(1) },
          { key: "ArrowUp", run: () => keys.current.move(-1) },
          { key: "Escape", run: () => keys.current.escape() },
        ]),
      ),
    ],
    onUpdate: (u: ViewUpdate) => {
      const had = u.startState.field(ghostField);
      const has = u.state.field(ghostField);
      if (had && !has) unlockHeight();
      if (u.docChanged) {
        const value = u.state.doc.toString();
        setText(value);
        onTextChangeRef.current?.(value);
        schedule();
        if (!u.transactions.some((tr) => tr.isUserEvent("input.complete"))) {
          clearTimeout(profileTimer.current);
          profileTimer.current = setTimeout(() => syncProfile(), PROFILE_IDLE_MS);
        }
      } else if (had && !has) {
        resetSuggestions(); // the cursor moved away
      }
    },
  });

  const syncProfile = useCallback(async () => {
    if (DEMO_MODE) return; // the public demo's profile is read-only
    const text = viewRef.current?.state.doc.toString() ?? "";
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
      track("profile_updated", { accepted: accepted.length, dismissed: dismissed.length });
    } catch (e) {
      // Put the feedback back so the next sync retries it.
      feedback.current.accepted.unshift(...accepted);
      feedback.current.dismissed.unshift(...dismissed);
      console.warn("[profile]", e);
    }
  }, [viewRef]);

  // Also sync when the user leaves the tab.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && syncProfile();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [syncProfile]);

  // The page is vertically centered, so a new line moves the whole block up half a
  // line: glide there instead of jumping (FLIP: measure, offset back, animate to 0).
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.transition = "none";
    el.style.transform = "";
    const top = el.getBoundingClientRect().top + window.scrollY;
    const prev = lastTop.current;
    lastTop.current = top;
    if (prev === null || Math.abs(prev - top) < 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.style.transform = `translateY(${prev - top}px)`;
    requestAnimationFrame(() => {
      el.style.transition = "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)";
      el.style.transform = "";
    });
  }, [text]);

  function resetSuggestions() {
    more.current?.abort();
    more.current = undefined;
    exhausted.current = false;
    seen.current = new Set([0]);
    setSuggestions([]);
    setSelected(0);
    setDir(null);
  }

  function clear() {
    clearTimeout(timer.current);
    inflight.current?.abort();
    resetSuggestions();
  }

  const fetchSuggestions = useCallback(async () => {
    const v = viewRef.current;
    const sel = v?.state.selection.main;
    if (!v || !sel?.empty) return;

    const pos = sel.head;
    const doc = v.state.doc.toString();
    const before = doc.slice(0, pos);
    const after = doc.slice(pos);
    // Only suggest at the end of the document (ghost text would cover text below otherwise).
    if (!before.trim() || after.trim()) return;

    const controller = new AbortController();
    inflight.current = controller;
    try {
      const list = await requestSuggestions({ before, after }, controller.signal);
      // Drop stale results if the user kept typing or moved the caret.
      const now = viewRef.current?.state;
      if (!now || now.doc.toString() !== doc || now.selection.main.head !== pos || !now.selection.main.empty) return;
      setError(null);
      setAnchor(pos);
      setSelected(0);
      setDir(null);
      setSuggestions(list);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [viewRef]);

  // Append new suggestions for the same spot, avoiding the ones already shown.
  const loadMore = useCallback(async () => {
    const v = viewRef.current;
    if (!v || more.current || exhausted.current || suggestions.length >= MAX_SUGGESTIONS) return;
    const doc = v.state.doc.toString();
    const before = doc.slice(0, anchor);
    const after = doc.slice(anchor);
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
  }, [anchor, suggestions, viewRef]);

  function schedule() {
    clear();
    timer.current = setTimeout(fetchSuggestions, DEBOUNCE_MS);
  }

  // Keep the drawn ghost in step with the selected suggestion, and the key hints under it.
  useLayoutEffect(() => {
    const v = viewRef.current;
    const el = box.current;
    if (!v || !el) return;
    const current = v.state.field(ghostField);
    if (!suggestions.length) {
      unlockHeight();
      if (current) v.dispatch({ effects: setGhost.of(null) });
      return;
    }
    const ghostText = suggestions[selected];
    const key = `${anchor}:${selected}:${ghostText}`;
    if (current?.key !== key) {
      if (!current) el.style.height = `${el.offsetHeight}px`;
      v.dispatch({ effects: setGhost.of({ pos: anchor, text: ghostText, dir, key }) });
    }
    const line = el.querySelector(".cm-ghost")?.closest(".cm-line");
    if (line && hints.current) {
      hints.current.style.top = `${line.getBoundingClientRect().bottom - el.getBoundingClientRect().top + 12}px`;
    }
  }, [suggestions, selected, dir, anchor, viewRef, unlockHeight]);

  // Wraps both ways (↑ on the first goes to the last). Once all but one have been
  // shown, the next batch loads so the wheel never runs out.
  useEffect(() => {
    const visible = suggestions.length > 0;
    keys.current = {
      tab: (via = "key") => {
        // Never lose focus to Tab in a writing app.
        const v = viewRef.current;
        const suggestion = suggestions[selected];
        if (!visible || !v || !suggestion) return true;
        const caret = anchor + suggestion.length;
        v.dispatch({
          changes: { from: anchor, insert: suggestion },
          selection: { anchor: caret },
          effects: [setGhost.of(null), setFlash.of({ from: anchor, to: caret })],
          userEvent: "input.complete",
          scrollIntoView: true,
        });
        feedback.current.accepted.push(suggestion);
        track("suggestion_accepted", { via, words: suggestion.trim().split(/\s+/).length, choice: selected + 1 });
        setTimeout(() => viewRef.current?.dispatch({ effects: setFlash.of(null) }), ACCEPT_FADE_MS);
        return true;
      },
      move: (delta) => {
        if (!visible) return false;
        const n = suggestions.length;
        const next = (((selected + delta) % n) + n) % n;
        setSelected(next);
        setDir(delta > 0 ? "down" : "up");
        seen.current.add(next);
        if (seen.current.size >= n - 1) loadMore();
        return true;
      },
      escape: (via = "key") => {
        if (!visible) return false;
        track("suggestion_dismissed", { via });
        feedback.current.dismissed.push(suggestions[selected]);
        clear();
        return true;
      },
    };
  });

  // A tap on the ghost text accepts it.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const accept = () => keys.current.tab("tap");
    el.addEventListener(ACCEPT_EVENT, accept);
    return () => el.removeEventListener(ACCEPT_EVENT, accept);
  }, []);

  const visible = suggestions.length > 0;
  const touch = useTouch();

  return (
    <div ref={box} className="relative w-full">
      <div ref={parent} className={EDITOR} />
      {/* Key hints under the line; on touch screens the same keys, tappable. */}
      <div ref={hints} className={`absolute ${touch ? "right-0" : "left-0"} ${visible ? "" : "hidden"}`}>
        {touch ? (
          <TouchKeys
            onPrev={() => keys.current.move(-1)}
            onNext={() => keys.current.move(1)}
            onAccept={() => keys.current.tab("button")}
            onDismiss={() => keys.current.escape("button")}
          />
        ) : (
          <KeyHints />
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
    <div className="flex items-center gap-2">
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
