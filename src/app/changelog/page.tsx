import type { Metadata } from "next";
import { CHANGELOG } from "@/components/landing/changelog";
import { Header } from "@/components/landing/Hero";

export const metadata: Metadata = {
  title: "Changelog · Tabs",
  description: "What's new in Tabs.",
};

// Same type rules as the app: one size, hierarchy from weight and colour only.
// Each release: its date in the left column, title and changes on the right.
export default function ChangelogPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pt-44 pb-32 text-lg leading-7">
        {/* No visible title: the releases speak for themselves. Kept for screen readers. */}
        <h1 className="sr-only">Changelog</h1>

        <ol className="flex flex-col gap-20">
          {CHANGELOG.map((release) => (
            <li key={release.date} className="grid gap-x-12 gap-y-2 sm:grid-cols-[9rem_1fr]">
              <time dateTime={release.date} className="text-muted">
                {formatDate(release.date)}
              </time>
              <div>
                <h2 className="font-medium">{release.title}</h2>
                <ul className="mt-4 flex flex-col gap-4">
                  {release.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}

function formatDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
