// The mark: just a text cursor.
// The scroll-driven version (a dot that grows into the cursor) lives in Problem.tsx.
export const MARK_VIEWBOX = "0 0 12 32";

export default function Mark({ className = "", blink = false }: { className?: string; blink?: boolean }) {
  return (
    <svg viewBox={MARK_VIEWBOX} aria-hidden className={className} fill="currentColor">
      <rect x="4" y="2" width="4" height="28" rx="2" className={blink ? "caret-blink" : ""} />
    </svg>
  );
}
