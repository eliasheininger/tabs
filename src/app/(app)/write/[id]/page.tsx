import { Suspense } from "react";
import { TextSkeleton } from "@/components/Loading";
import WriteApp from "@/components/WriteApp";
import { PAGE } from "@/components/layout";

export default function EntryPage({ params }: PageProps<"/write/[id]">) {
  // Params are runtime data under Cache Components, so read them inside Suspense.
  return (
    <Suspense
      fallback={
        <main className={PAGE}>
          <TextSkeleton />
        </main>
      }
    >
      {params.then(({ id }) => (
        <WriteApp key={id} entryId={id} />
      ))}
    </Suspense>
  );
}
