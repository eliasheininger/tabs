"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Kbd } from "@/components/ui/kbd";

// ⌥ + letter: never clashes with browser shortcuts or typing. Matched on
// e.code so it works on any keyboard layout (⌥ turns letters into symbols).
const LINKS = [
  { href: "/write", label: "Write", key: "W" },
  { href: "/entries", label: "Entries", key: "E" },
  { href: "/profile", label: "Profile", key: "P" },
];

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
    <nav className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between px-6 py-5 text-xs">
      <span className="pointer-events-auto">
        {failed && (
          <button type="button" onClick={onSave} title="Not saved. Press ⌘ S to retry." aria-label="Not saved. Retry">
            <Kbd className="text-foreground!">⌘ S</Kbd>
          </button>
        )}
      </span>
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {LINKS.map(({ href, label, key }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2 transition-colors ${active ? "text-foreground" : "text-muted hover:text-foreground"}`}
            >
              {label}
              <Kbd>⌥ {key}</Kbd>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
