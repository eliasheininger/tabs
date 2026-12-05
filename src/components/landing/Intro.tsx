"use client";

import { stagger, useAnimate, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

const EASE = [0.65, 0, 0.35, 1] as const;

// Opening animation, after causal.so: on a blank page a dot appears in the middle of the
// screen and stretches into the cursor, which then glides up into its place above the
// headline while everything else rises in. Elements take part via data-intro="mark" (the
// hero's mark) and data-intro="fade"; `.intro-pending` (globals.css) keeps them hidden until then.
export default function Intro({ children }: { children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLElement>();
  const reduced = useReducedMotion();

  useEffect(() => {
    // React may mount twice in dev, which stops the first run (useAnimate cleans up): just replay.
    let cancelled = false;
    const root = scope.current;
    const mark = root.querySelector<HTMLElement>('[data-intro="mark"]');
    const caret = mark?.querySelector("rect");
    const fades = root.querySelectorAll<HTMLElement>('[data-intro="fade"]');
    const done = () => root.classList.remove("intro-pending");
    if (reduced || !mark || !caret) {
      done();
      return;
    }

    async function play() {
      const r = mark!.getBoundingClientRect();
      const dy = window.innerHeight / 2 - (r.top + r.height / 2);
      // Start as a dot (same drawing as the scroll mark in Problem.tsx), big, mid-screen.
      for (const [k, v] of Object.entries({ x: 3, y: 13, width: 6, height: 6, rx: 3 })) caret!.setAttribute(k, String(v));
      await animate(mark!, { y: dy, scale: 2.2, opacity: 0 }, { duration: 0 });
      await animate(mark!, { opacity: 1 }, { duration: 0.35, ease: "easeOut" });
      await animate(caret!, { attrX: 4, attrY: 2, width: 4, height: 28, rx: 2 }, { duration: 0.5, ease: EASE, delay: 0.15 });
      await new Promise((r) => setTimeout(r, 300));
      if (cancelled) return;
      animate(mark!, { y: 0, scale: 1 }, { duration: 0.9, ease: EASE });
      await animate(
        [...fades],
        { opacity: [0, 1], y: [18, 0] },
        { duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: stagger(0.08, { startDelay: 0.45 }) },
      );
      done();
    }
    play();
    return () => {
      cancelled = true;
    };
  }, [animate, reduced, scope]);

  return (
    <main ref={scope} className="intro-pending flex flex-1 flex-col">
      {children}
    </main>
  );
}
