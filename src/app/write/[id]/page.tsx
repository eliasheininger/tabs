import { Suspense } from "react";
import WriteApp from "@/components/WriteApp";

export default function EntryPage({ params }: PageProps<"/write/[id]">) {
  // Params are runtime data under Cache Components, so read them inside Suspense.
  return (
    <Suspense fallback={null}>
      {params.then(({ id }) => (
        <WriteApp key={id} entryId={id} />
      ))}
    </Suspense>
  );
}
