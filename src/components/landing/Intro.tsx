"use client";

import { stagger, useAnimate, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const EASE = [0.65, 0, 0.35, 1] as const;

// Once per page load: coming back to the landing from another page of the site (e.g. the
// writing page) shows it as it is, without replaying. A reload plays it again.
let played = false;

// The caret's resting shape in Mark.tsx, which the intro stretches the dot into.
const CARET = { x: 4, y: 2, width: 4, height: 28, rx: 2 };

// Opening animation, after causal.so: on a blank page a dot appears in the middle of the
// screen and stretches into the cursor, which then glides up into its place above the
// headline while everything else rises in. Elements take part via data-intro="mark" (the
// hero's mark) and data-intro="fade"; `.intro-pending` (globals.css) keeps them hidden until then.
export default function Intro({ children }: { children: React.ReactNode }) {
  const [scope, animate] = useAnimate<HTMLElement>();
  const reduced = useReducedMotion();
  // A fresh mount after it played starts visible (no hidden-until-intro class).
  const [skip] = useState(() => played);

  // Also runs again when the page comes back from the background (cacheComponents keeps
  // visited pages alive), so it checks `played` each time, not only on mount.
  useEffect(() => {
    let cancelled = false;
    const root = scope.current;
    const mark = root.querySelector<HTMLElement>('[data-intro="mark"]');
    const caret = mark?.querySelector("rect");
    const fades = root.querySelectorAll<HTMLElement>('[data-intro="fade"]');
    const show = () => root.classList.remove("intro-pending");
    if (reduced || !mark || !caret) return show();

    // Everything where the intro leaves it, at once (left mid-way, it may be stuck there):
    // the animation only adds inline styles, so clearing them is the resting state.
    if (played) {
      for (const el of [mark, ...fades]) {
        el.style.removeProperty("transform");
        el.style.removeProperty("opacity");
      }
      for (const [k, v] of Object.entries(CARET)) caret.setAttribute(k, String(v));
      return show();
    }
    // React's dev double-mount stops the first run at once, before this fires: only a run
    // that's still going counts as played. A timer, not an animation frame, so it holds even
    // where frames stall (a background tab).
    const claim = setTimeout(() => {
      if (!cancelled) played = true;
    }, 0);

    async function play() {
      const r = mark!.getBoundingClientRect();
      const dy = window.innerHeight / 2 - (r.top + r.height / 2);
      // Start as a dot (same drawing as the scroll mark in Problem.tsx), big, mid-screen.
      for (const [k, v] of Object.entries({ x: 3, y: 13, width: 6, height: 6, rx: 3 })) caret!.setAttribute(k, String(v));
      await animate(mark!, { y: dy, scale: 2.2, opacity: 0 }, { duration: 0 });
      await animate(mark!, { opacity: 1 }, { duration: 0.35, ease: "easeOut" });
      const { x, y, width, height, rx } = CARET;
      await animate(caret!, { attrX: x, attrY: y, width, height, rx }, { duration: 0.5, ease: EASE, delay: 0.15 });
      await new Promise((r) => setTimeout(r, 300));
      if (cancelled) return;
      animate(mark!, { y: 0, scale: 1 }, { duration: 0.9, ease: EASE });
      await animate(
        [...fades],
        { opacity: [0, 1], y: [18, 0] },
        { duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: stagger(0.08, { startDelay: 0.45 }) },
      );
      show();
    }
    play();
    return () => {
      cancelled = true;
      clearTimeout(claim);
    };
  }, [animate, reduced, scope]);

  return (
    <main ref={scope} className={`${skip ? "" : "intro-pending "}flex flex-1 flex-col`}>
      {children}
    </main>
  );
}
