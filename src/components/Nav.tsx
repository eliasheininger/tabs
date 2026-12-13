"use client";

import { BookOpen, Brain, SquarePen, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useNavState } from "@/components/navState";
import { Kbd } from "@/components/ui/kbd";

// ⌥ + letter (⌥ T, the theme, lives in ThemeToggle): never clashes with browser shortcuts or typing. Matched on
// e.code so it works on any keyboard layout (⌥ turns letters into symbols).
const LINKS: { href: string; label: string; key: string; Icon: LucideIcon }[] = [
  { href: "/write", label: "New Entry", key: "W", Icon: SquarePen },
  { href: "/entries", label: "Entries", key: "E", Icon: BookOpen },
  { href: "/context", label: "Context", key: "C", Icon: Brain },
];

// An opened entry (/write/<id>) belongs to Entries; only a blank /write is "New Entry".
function isActive(path: string | null, href: string) {
  if (!path) return false;
  if (href === "/write") return path === "/write";
  if (href === "/entries") return path === "/entries" || path.startsWith("/write/");
  return path === href || path.startsWith(`${href}/`);
}

// Rendered once by the (app) layout, so it stays put between pages. The page's save
// state (failed save, ⌘ S, New Entry in place) comes from navState.
export default function Nav() {
  const path = usePathname();
  const router = useRouter();
  const { failed, onSave, onNewEntry } = useNavState();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (onSave && e.metaKey && !e.altKey && !e.shiftKey && e.code === "KeyS") {
        e.preventDefault();
        onSave();
        return;
      }
      if (!e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = LINKS.find((l) => e.code === `Key${l.key}`);
      if (!link) return;
      e.preventDefault();
      if (link.href === "/write" && onNewEntry) onNewEntry();
      else router.push(link.href);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, onSave, onNewEntry]);

  return (
    <>
      {failed && (
        <button
          type="button"
          onClick={onSave}
          title="Not saved. Press ⌘ S to retry."
          aria-label="Not saved. Retry"
          className="fixed top-5 right-6 z-10 lg:right-auto lg:left-6"
        >
          <Kbd className="text-foreground!">⌘ S</Kbd>
        </button>
      )}
      <NavLinks path={path} onNewEntry={onNewEntry} />
    </>
  );
}

/** The links alone. Also the static fallback (no item highlighted) while the path isn't known yet. */
export function NavLinks({ path = null, onNewEntry }: { path?: string | null; onNewEntry?: () => void }) {
  return (
    // Same text size as the writing; ⌥ W/E/C still work. Wide screens: fixed center left.
    // Narrower ones: the same stack at the top of the page, inside its 200px top padding.
    <nav className="absolute top-8 left-6 z-10 flex flex-col gap-3 text-lg lg:fixed lg:top-1/2 lg:left-8 lg:-translate-y-1/2">
      {LINKS.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={(e) => {
            if (href !== "/write" || !onNewEntry) return;
            e.preventDefault();
            onNewEntry();
          }}
          className={`flex items-center gap-2.5 transition-colors ${isActive(path, href) ? "text-foreground" : "text-muted hover:text-foreground"}`}
        >
          <Icon className="size-[18px] shrink-0" strokeWidth={1.75} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
