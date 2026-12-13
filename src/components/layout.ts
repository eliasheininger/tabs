// Shared look: one column, one text size. Hierarchy comes only from
// weight (regular / medium) and color (foreground / muted).
// Content is always vertically centered, like the nav, so its middle lines up with
// "Entries". Taller than the screen, it starts below the top fade and scrolls; the
// padding matches the fade (200px, in the root layout) so no line stays hidden in it.
export const PAGE = "mx-auto flex min-h-screen w-full max-w-2xl flex-1 flex-col justify-center px-6 py-[200px]";
// Sits just above the first line without pushing the text down (was used for the copy button,
// src/components/CopyButton.tsx, which is kept for later but not shown right now).
export const ABOVE = "h-0 -translate-y-13";
export const TEXT = "w-full whitespace-pre-wrap break-words text-lg leading-7";
// CodeMirror editors (markdown.ts) handle their own wrapping: just size and line height.
export const EDITOR = "w-full text-lg leading-7";

// Grow a textarea to fit its content so the page scrolls, not the textarea.
// Measuring means collapsing it for a moment, which shortens the page and makes
// the browser pull the scroll position up; put it back before the next paint.
export function autosize(ta: HTMLTextAreaElement) {
  const y = window.scrollY;
  ta.style.height = "auto";
  ta.style.height = `${ta.scrollHeight}px`;
  if (window.scrollY !== y) window.scrollTo(0, y);
}

// Small outline icon button (shadcn-style): light grey border, grey icon, darker on hover.
export const ICON_BUTTON =
  "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition-[color,background-color,scale] duration-150 ease-out hover:bg-foreground/[0.06] hover:text-foreground active:scale-[0.94]";
