"use client";

import { motion, type Transition, type Variants } from "framer-motion";

// Three features in a row (after Linear's): clean isometric line drawings that rearrange
// on hover. Copy leans on how the product gets better the more you write.
const FEATURES = [
  {
    title: "Learns as you write",
    body: "Every entry, every Tab and every Esc feeds a writer profile. The more you write, the more it sounds like you.",
    Figure: Layers,
  },
  {
    title: "Remembers your world",
    body: "Names, projects and spellings get picked up as you go, so it never gets the people you write about wrong.",
    Figure: Blocks,
  },
  {
    title: "Faster than your next thought",
    body: "Suggestions land in about half a second, so you stay in flow instead of waiting on a chatbot.",
    Figure: Plates,
  },
];

export default function Features() {
  return (
    // Starts right where the pinned section above ends, so it only shows once that has scrolled away.
    <section className="mx-auto grid w-full max-w-7xl gap-x-14 px-6 pt-12 pb-40 md:grid-cols-3">
      {FEATURES.map(({ title, body, Figure }, i) => (
        <motion.div
          key={title}
          initial="rest"
          animate="rest"
          whileHover="hover"
          whileTap="hover"
          className="group flex flex-col py-10 md:py-2"
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: i * 0.1 }}
          >
            <div className="mb-10 flex h-80 items-center lg:h-96 justify-center text-foreground/45 transition-colors duration-500 group-hover:text-foreground/85">
              <Figure />
            </div>
            <h3 className="text-lg font-medium">{title}</h3>
            <p className="mt-2 text-lg text-muted">{body}</p>
          </motion.div>
        </motion.div>
      ))}
    </section>
  );
}

// --- Isometric drawing ------------------------------------------------------------

type Pt = [number, number];
const C = Math.cos(Math.PI / 6);
// World (x right-down, y left-down, z up) → screen.
const P = (x: number, y: number, z: number): Pt => [(x - y) * C, (x + y) * 0.5 - z];
const f = (n: number) => n.toFixed(2);
const line = (a: Pt, b: Pt) => `M${f(a[0])},${f(a[1])}L${f(b[0])},${f(b[1])}`;

// A closed polygon with its corners rounded off (radius r, capped at half of each edge).
function rounded(pts: Pt[], r: number) {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const toward = (q: Pt): Pt => {
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(r, len / 2) / len;
      return [p[0] + dx * k, p[1] + dy * k];
    };
    const a = toward(pts[(i - 1 + n) % n]);
    const b = toward(pts[(i + 1) % n]);
    d += `${i ? "L" : "M"}${f(a[0])},${f(a[1])}Q${f(p[0])},${f(p[1])} ${f(b[0])},${f(b[1])}`;
  }
  return d + "Z";
}

const SPRING: Transition = { type: "spring", stiffness: 140, damping: 20, mass: 0.9 };

// A box with its three visible faces, opaque so it hides what's behind it.
function Box({ x, y, z, w, d, h, r = 3 }: { x: number; y: number; z: number; w: number; d: number; h: number; r?: number }) {
  return (
    <g fill="var(--background)">
      <path d={rounded([P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)], r)} />
      <path d={rounded([P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)], r)} />
      <path d={rounded([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], r)} />
    </g>
  );
}

function Svg({ viewBox, children }: { viewBox: string; children: React.ReactNode }) {
  return (
    <svg
      viewBox={viewBox}
      aria-hidden
      className="h-full w-auto overflow-visible"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {children}
    </svg>
  );
}

// FIG 1: a stack of pages (entries) that builds up. On hover the layers lift apart and
// the top page, with its lines of writing, rises highest.
function Layers() {
  const N = 6;
  const W = 120;
  const layer: Variants = {
    rest: { y: 0, transition: SPRING },
    hover: (i: number) => ({ y: -i * 9 - (i === N - 1 ? 22 : 0), transition: { ...SPRING, delay: i * 0.03 } }),
  };
  return (
    <Svg viewBox="-125 -175 250 310">
      {Array.from({ length: N }, (_, i) => (
        <motion.g key={i} custom={i} variants={layer}>
          <Box x={0} y={0} z={i * 15} w={W} d={W} h={8} r={4} />
          {i === N - 1 &&
            [78, 64, 84, 50, 30].map((len, k) => {
              const z = i * 15 + 8;
              return (
                <motion.path
                  key={k}
                  d={line(P(22, 26 + k * 15, z), P(22 + len, 26 + k * 15, z))}
                  variants={{ rest: { pathLength: 1, opacity: 0.9 }, hover: { pathLength: [0, 1], opacity: 1 } }}
                  transition={{ duration: 0.5, delay: 0.15 + k * 0.08, ease: "easeOut" }}
                />
              );
            })}
        </motion.g>
      ))}
    </Svg>
  );
}

// FIG 2: blocks of remembered things (people, projects, spellings), each with a small
// grid on top. On hover they part and one more lands on the stack.
function Blocks() {
  const S = 50;
  const G = 60;
  // Back to front so nearer blocks cover farther ones.
  const blocks = [
    { x: 0, y: 0, h: 70, dx: -1, dy: -1 },
    { x: G, y: 0, h: 50, dx: 1, dy: -1 },
    { x: 0, y: G, h: 50, dx: -1, dy: 1 },
    { x: G, y: G, h: 40, dx: 1, dy: 1 },
  ];
  const part: Variants = {
    rest: { x: 0, y: 0, transition: SPRING },
    hover: ({ dx, dy }: { dx: number; dy: number }) => {
      const k = 9; // world units
      return { x: (dx - dy) * k * C, y: (dx + dy) * k * 0.5, transition: SPRING };
    },
  };
  const dots = (x: number, y: number, z: number) =>
    [0, 1, 2].flatMap((r) =>
      [0, 1, 2].map((c) => {
        const [px, py] = P(x + 19 + c * 6, y + 19 + r * 6, z);
        return <circle key={`${r}${c}`} cx={px} cy={py} r={0.9} fill="currentColor" stroke="none" />;
      }),
    );
  return (
    <Svg viewBox="-125 -150 250 300">
      <g transform="translate(0 -18)">
        {blocks.map((b, i) => (
          <motion.g key={i} custom={b} variants={part}>
            <Box x={b.x} y={b.y} z={0} w={S} d={S} h={b.h} r={4} />
            {dots(b.x, b.y, b.h)}
            {i === 3 && (
              <motion.g
                variants={{
                  rest: { y: -60, opacity: 0, transition: { duration: 0.25 } },
                  hover: { y: 0, opacity: 1, transition: { ...SPRING, delay: 0.12 } },
                }}
              >
                <Box x={b.x} y={b.y} z={b.h + 6} w={S} d={S} h={18} r={4} />
              </motion.g>
            )}
          </motion.g>
        ))}
      </g>
    </Svg>
  );
}

// FIG 3: thin plates receding like frames of motion. On hover they stretch out, the way
// a fast thing leaves a trail.
function Plates() {
  const N = 12;
  const plate: Variants = {
    rest: { x: 0, y: 0, transition: SPRING },
    hover: (i: number) => {
      const k = i * 5; // extra spacing along y, in world units
      return { x: -k * C, y: k * 0.5, transition: { ...SPRING, delay: (N - i) * 0.015 } };
    },
  };
  return (
    <Svg viewBox="-150 -125 260 270">
      <g transform="translate(10 0)">
        {Array.from({ length: N }, (_, i) => (
          <motion.g key={i} custom={i} variants={plate}>
            <Box x={0} y={i * 8} z={0} w={70 + (N - i) * 3} d={2.5} h={18 + (N - 1 - i) * 9} r={1.5} />
          </motion.g>
        ))}
      </g>
    </Svg>
  );
}
