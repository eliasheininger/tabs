import { Skeleton } from "@/components/ui/skeleton";

// Loading placeholders shaped like the real content (text-lg, 28px lines), so
// nothing jumps when it arrives. Bars sit centered in each line box.

function Line({ width, className = "" }: { width: string; className?: string }) {
  return (
    <span className="flex h-7 items-center">
      <Skeleton className={`h-4 ${className}`} style={{ width }} />
    </span>
  );
}

/** A few lines of writing: an entry or the Context text while it loads. */
export function TextSkeleton({ heading = false }: { heading?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex w-full flex-col">
      {heading && (
        <span className="mb-4 flex h-10 items-center">
          <Skeleton className="h-6 w-2/5" />
        </span>
      )}
      <Line width="92%" />
      <Line width="84%" />
      <Line width="88%" />
      <Line width="55%" />
    </div>
  );
}

/** Entries list rows: a title and a two-line preview, same spacing as the list. */
export function EntriesSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul aria-busy="true" aria-label="Loading entries" className="flex flex-col gap-8">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i}>
          <Line width={`${[46, 62, 38, 54, 42][i % 5]}%`} />
          <Line width="96%" className="opacity-60" />
          <Line width={`${[70, 58, 76, 64, 50][i % 5]}%`} className="opacity-60" />
        </li>
      ))}
    </ul>
  );
}
