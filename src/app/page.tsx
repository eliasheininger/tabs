import Link from "next/link";

// Landing page placeholder — replaced later.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6">
      <h1 className="text-3xl font-medium tracking-tight">Ghostwriter</h1>
      <p className="max-w-md text-center text-muted">
        Write. Press Tab. Suggestions that get better the more you write.
      </p>
      <Link
        href="/write"
        className="rounded-full bg-foreground px-5 py-2 text-sm text-background transition-opacity hover:opacity-80"
      >
        Start writing
      </Link>
    </main>
  );
}
