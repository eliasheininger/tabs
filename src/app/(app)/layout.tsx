import { Suspense } from "react";
import Nav, { NavLinks } from "@/components/Nav";

// Writing, Entries and Context share this layout, so the nav is part of the static
// shell: it shows at once and stays put while you move between pages.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* The active item needs the path, which /write/[id] only knows at request time:
          until then the same links show without a highlight. */}
      <Suspense fallback={<NavLinks />}>
        <Nav />
      </Suspense>
      {children}
    </>
  );
}
