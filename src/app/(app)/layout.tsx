import { Suspense } from "react";
import DemoNotice from "@/components/DemoNotice";
import Nav, { NavLinks } from "@/components/Nav";
import { DEMO_MODE } from "@/lib/supabase";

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
      {/* Only on the public demo deployment (DEMO_MODE=true). */}
      {DEMO_MODE && <DemoNotice />}
    </>
  );
}
