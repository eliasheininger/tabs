import { Suspense } from "react";
import DemoNotice from "@/components/DemoNotice";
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
      {/* The deployed site runs on the shared demo tables; your own setup sets a prefix. */}
      {!process.env.SUPABASE_TABLE_PREFIX && <DemoNotice />}
    </>
  );
}
