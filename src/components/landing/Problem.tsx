"use client";

import { motion, type MotionValue, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { MARK_VIEWBOX } from "@/components/landing/Mark";

// Scroll-driven, pinned for a few screens: the problem fills in word by word, then
// gives way to the answer, which fills in the same way. Meanwhile the mark grows from a
// dot into the cursor.
const PROBLEM = "AI will happily write the whole thing for you. It just won't sound like you.";
const ANSWER = "Here, AI only suggests the next few words, in your voice. You stay the writer.";

export default function Problem() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });

  const problemOpacity = useTransform(p, [0.46, 0.54], [1, 0]);
  const problemY = useTransform(p, [0.46, 0.56], [0, -28]);
  const answerOpacity = useTransform(p, [0.52, 0.58], [0, 1]);
  const answerY = useTransform(p, [0.52, 0.6], [28, 0]);

  return (
    <section ref={ref} className="relative h-[340vh]">
      <div className="sticky top-0 flex h-screen flex-col items-center justify-center gap-14 overflow-hidden px-6">
        <ScrollMark p={p} />
        <div className="grid max-w-2xl text-center text-2xl leading-snug font-medium tracking-tight text-balance sm:text-3xl">
          <motion.p style={{ opacity: problemOpacity, y: problemY }} className="col-start-1 row-start-1">
            <Words text={PROBLEM} p={p} from={0.04} to={0.36} />
          </motion.p>
          <motion.p style={{ opacity: answerOpacity, y: answerY }} className="col-start-1 row-start-1">
            <Words text={ANSWER} p={p} from={0.6} to={0.9} />
          </motion.p>
        </div>
      </div>
    </section>
  );
}

// Each word goes from faint to full ink as its slice of the scroll passes.
function Words({ text, p, from, to }: { text: string; p: MotionValue<number>; from: number; to: number }) {
  const words = text.split(" ");
  const step = (to - from) / words.length;
  return words.map((w, i) => (
    <Word key={i} p={p} start={from + i * step} end={from + (i + 1.6) * step}>
      {w}
      {i < words.length - 1 ? " " : ""}
    </Word>
  ));
}

function Word({ p, start, end, children }: { p: MotionValue<number>; start: number; end: number; children: React.ReactNode }) {
  const opacity = useTransform(p, [start, end], [0.15, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
}

// A dot that grows into the cursor (the mark) as the problem lands.
function ScrollMark({ p }: { p: MotionValue<number> }) {
  const height = useTransform(p, [0.3, 0.4], [6, 28]);
  const y = useTransform(p, [0.3, 0.4], [13, 2]);
  const width = useTransform(p, [0.3, 0.4], [6, 4]);
  const x = useTransform(p, [0.3, 0.4], [3, 4]);
  const rx = useTransform(p, [0.3, 0.4], [3, 2]);

  return (
    <svg viewBox={MARK_VIEWBOX} aria-hidden className="h-12 w-auto overflow-visible" fill="currentColor">
      <motion.rect x={x} y={y} width={width} height={height} rx={rx} />
    </svg>
  );
}
