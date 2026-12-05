// Shared look: one column, one text size. Hierarchy comes only from
// weight (regular / medium) and color (foreground / muted).
export const PAGE = "mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 pt-16 pb-24";
export const TEXT = "w-full whitespace-pre-wrap break-words text-lg leading-7";

// Grow a textarea to fit its content so the page scrolls, not the textarea.
// Measuring means collapsing it for a moment, which shortens the page and makes
// the browser pull the scroll position up; put it back before the next paint.
export function autosize(ta: HTMLTextAreaElement) {
  const y = window.scrollY;
  ta.style.height = "auto";
  ta.style.height = `${ta.scrollHeight}px`;
  if (window.scrollY !== y) window.scrollTo(0, y);
}
