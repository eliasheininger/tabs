"use client";

import { useEffect, useState } from "react";
import { ProgressiveBlur } from "@/components/ui/skiper-ui/skiper41";

// Text softly blurs out under the top and bottom edges as it scrolls (Skiper UI).
// Only while the page can scroll: a page that fits has nothing to fade, and
// fading it would just hide its first and last lines.
export default function ScrollFades() {
  const [scrolls, setScrolls] = useState(false);

  useEffect(() => {
    const check = () => setScrolls(document.documentElement.scrollHeight > window.innerHeight + 1);
    const observer = new ResizeObserver(check);
    observer.observe(document.body);
    window.addEventListener("resize", check);
    check();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", check);
    };
  }, []);

  return (
    <div
      aria-hidden
      className={`pointer-events-none fixed inset-0 z-[5] transition-opacity duration-500 ease-in-out ${scrolls ? "opacity-100" : "opacity-0"}`}
    >
      <ProgressiveBlur position="top" backgroundColor="var(--background)" height="200px" solidUntil="0%" />
      <ProgressiveBlur position="bottom" backgroundColor="var(--background)" height="200px" solidUntil="0%" />
    </div>
  );
}
