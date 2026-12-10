"use client";

// Shared CodeMirror setup for the writing surfaces: plain markdown text, shown
// "live preview" style (like Obsidian). Headings, bold, italics, code and links
// show their style, and their markdown marks hide unless the cursor is on them.

import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxTree } from "@codemirror/language";
import { EditorSelection, EditorState, type Extension, type Range } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  type ViewUpdate,
  keymap,
  placeholder as placeholderText,
} from "@codemirror/view";
import { useEffect, useRef } from "react";

const hidden = Decoration.replace({});
const muted = Decoration.mark({ class: "cm-md-mark" });
const INLINE: Record<string, string> = {
  StrongEmphasis: "cm-md-strong",
  Emphasis: "cm-md-em",
  Strikethrough: "cm-md-strike",
  InlineCode: "cm-md-code",
  Link: "cm-md-link",
};
// Marks that belong to an inline element and hide with it.
const INLINE_MARKS = new Set(["EmphasisMark", "CodeMark", "StrikethroughMark", "LinkMark", "URL", "LinkTitle"]);

function buildDecorations(view: EditorView): DecorationSet {
  const { state } = view;
  const focused = view.hasFocus;
  const touches = (from: number, to: number) =>
    focused && state.selection.ranges.some((r) => r.from <= to && r.to >= from);
  const lineTouched = (pos: number) => {
    const line = state.doc.lineAt(pos);
    return touches(line.from, line.to);
  };

  const decos: Range<Decoration>[] = [];
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter(node) {
        const name = node.name;
        const heading = /^(?:ATX|Setext)Heading(\d)$/.exec(name);
        if (heading) {
          for (let pos = node.from; pos <= node.to; ) {
            const line = state.doc.lineAt(pos);
            decos.push(Decoration.line({ class: `cm-md-heading cm-md-h${heading[1]}` }).range(line.from));
            pos = line.to + 1;
          }
          return;
        }
        if (name === "HeaderMark") {
          // "# " disappears unless you're editing that line.
          if (lineTouched(node.from)) decos.push(muted.range(node.from, node.to));
          else {
            const end = state.doc.sliceString(node.to, node.to + 1) === " " ? node.to + 1 : node.to;
            if (end > node.from) decos.push(hidden.range(node.from, end));
          }
          return;
        }
        if (INLINE[name]) {
          decos.push(Decoration.mark({ class: INLINE[name] }).range(node.from, node.to));
          return;
        }
        if (INLINE_MARKS.has(name)) {
          const parent = node.node.parent;
          if (!parent || node.from === node.to) return;
          if (touches(parent.from, parent.to)) decos.push(muted.range(node.from, node.to));
          else decos.push(hidden.range(node.from, node.to));
          return;
        }
        if (name === "QuoteMark" || name === "ListMark" || name === "HorizontalRule" || name === "CodeInfo") {
          decos.push(muted.range(node.from, node.to));
        }
      },
    });
  }
  return Decoration.set(decos, true);
}

const livePreview = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = buildDecorations(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.selectionSet || u.viewportChanged || u.focusChanged) {
        this.decorations = buildDecorations(u.view);
      }
    }
  },
  { decorations: (v) => v.decorations },
);

// Blend into the page: same font, size and line height as the rest of the app.
const theme = EditorView.theme({
  "&": { color: "inherit", backgroundColor: "transparent", fontSize: "inherit" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "inherit", lineHeight: "inherit", overflow: "visible" },
  ".cm-content": { padding: "0", caretColor: "var(--foreground)" },
  ".cm-line": { padding: "0" },
  ".cm-placeholder": { color: "var(--muted)" },
});

export function markdownSetup(placeholder: string): Extension {
  return [
    history(),
    // markdown() first: Enter continues lists/quotes, Backspace removes their marks.
    markdown({ base: markdownLanguage }),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({ spellcheck: "false", autocorrect: "off", autocapitalize: "off" }),
    placeholderText(placeholder),
    livePreview,
    theme,
  ];
}

// Mounts a CodeMirror editor once; `onUpdate` sees every change (latest callback).
export function useMarkdownEditor({
  initial,
  placeholder,
  extensions,
  onUpdate,
  autoFocus = false,
  readOnly = false,
}: {
  initial: string;
  placeholder: string;
  /** Built once, when the editor mounts (so it may close over refs). */
  extensions?: () => Extension[];
  onUpdate?: (u: ViewUpdate) => void;
  autoFocus?: boolean;
  /** Shown but not editable (the public demo's Context). */
  readOnly?: boolean;
}) {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  });

  useEffect(() => {
    if (!parent.current) return;
    const v = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: initial,
        selection: EditorSelection.cursor(initial.length),
        extensions: [
          markdownSetup(placeholder),
          ...(extensions?.() ?? []),
          ...(readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : []),
          EditorView.updateListener.of((u) => onUpdateRef.current?.(u)),
        ],
      }),
    });
    view.current = v;
    if (autoFocus) v.focus();
    return () => {
      v.destroy();
      view.current = null;
    };
    // Created once per mount; later prop changes don't rebuild the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { parent, viewRef: view };
}

// Focus an editor inside `root` and put the cursor at the end (clicks on empty page space).
export function focusEnd(root: Element | null) {
  const el = root?.querySelector(".cm-editor");
  const v = el instanceof HTMLElement ? EditorView.findFromDOM(el) : null;
  if (!v) return false;
  v.focus();
  v.dispatch({ selection: EditorSelection.cursor(v.state.doc.length) });
  return true;
}
