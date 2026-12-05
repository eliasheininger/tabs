"use client";

import { motion } from "framer-motion";
import { useTheme } from "next-themes";
import { useEffect, useId, useSyncExternalStore } from "react";
import { ICON_BUTTON } from "@/components/layout";
import { useThemeToggle } from "@/components/ui/skiper-ui/skiper26";

// The new theme grows as a circle out of the bottom-right corner, where the button sits.
const WIPE = { variant: "circle", start: "bottom-right" } as const;
const MORPH = { ease: "easeInOut", duration: 0.35 } as const;

// Light/dark button, bottom right; ⌥ T does the same. The sun ↔ moon icon is
// Skiper UI's ThemeToggleButton2 (skiper4), wired to the real theme.
export default function ThemeToggle() {
  const { resolvedTheme } = useTheme();
  const { toggleTheme } = useThemeToggle(WIPE);
  const clip = useId();
  // False on the server and while hydrating, true after: the theme is only known
  // in the browser, so the button appears then (no mismatch, no morph on load).
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.code !== "KeyT") return;
      e.preventDefault();
      toggleTheme();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleTheme]);

  if (!mounted || !resolvedTheme) return null;
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light theme (⌥ T)" : "Dark theme (⌥ T)"}
      className={`${ICON_BUTTON} fixed right-6 bottom-6 z-10`}
    >
      <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor" strokeLinecap="round" className="size-4">
        <clipPath id={clip}>
          <motion.path
            initial={false}
            animate={{ y: isDark ? 10 : 0, x: isDark ? -12 : 0 }}
            transition={MORPH}
            d="M0-5h30a1 1 0 0 0 9 13v24H0Z"
          />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          <motion.circle initial={false} animate={{ r: isDark ? 10 : 8 }} transition={MORPH} cx="16" cy="16" />
          <motion.g
            initial={false}
            animate={{ rotate: isDark ? -100 : 0, scale: isDark ? 0.5 : 1, opacity: isDark ? 0 : 1 }}
            transition={MORPH}
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M16 5.5v-4" />
            <path d="M16 30.5v-4" />
            <path d="M1.5 16h4" />
            <path d="M26.5 16h4" />
            <path d="m23.4 8.6 2.8-2.8" />
            <path d="m5.7 26.3 2.9-2.9" />
            <path d="m5.8 5.8 2.8 2.8" />
            <path d="m23.4 23.4 2.9 2.9" />
          </motion.g>
        </g>
      </svg>
    </button>
  );
}
