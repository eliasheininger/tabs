"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Kbd } from "@/components/ui/kbd";


// ⌥ + letter (⌥ T, the theme, lives in ThemeToggle): never clashes with browser shortcuts or typing. Matched on
// e.code so it works on any keyboard layout (⌥ turns letters into symbols).
const LINKS = [
  { href: "/write", label: "New Entry", key: "W" },
  { href: "/entries", label: "Entries", key: "E" },
  { href: "/context", label: "Context", key: "C" },
];

// An opened entry (/write/<id>) belongs to Entries; only a blank /write is "New Entry".
function isActive(path: string, href: string) {
  if (href === "/write") return path === "/write";
  if (href === "/entries") return path === "/entries" || path.startsWith("/write/");
  return path === href || path.startsWith(`${href}/`);
}

type Props = {
  // Saving is silent. Only a failed save shows up: a ⌘ S key that retries.
  failed?: boolean;
  // ⌘ S saves right away (and never opens the browser's "Save page" dialog).
  onSave?: () => void;
};

export default function Nav({ failed = false, onSave }: Props) {
  const path = usePathname();
  const router = useRouter();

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
      router.push(link.href);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, onSave]);

  return (
    <>
      {failed && (
        <button
          type="button"
          onClick={onSave}
          title="Not saved. Press ⌘ S to retry."
          aria-label="Not saved. Retry"
          className="fixed top-5 left-6 z-10"
        >
          <Kbd className="text-foreground!">⌘ S</Kbd>
        </button>
      )}
      {/* Center left, same text size as the writing; ⌥ W/E/P still work. Hidden where it would overlap the text. */}
      <nav className="fixed top-1/2 left-8 z-10 hidden -translate-y-1/2 flex-col gap-3 text-lg lg:flex">
        {LINKS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`transition-colors ${isActive(path, href) ? "text-foreground" : "text-muted hover:text-foreground"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
