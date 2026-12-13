"use client";

import { motion, useInView, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

// A replay of the real writing surface. Every grey suggestion below is real output from
// /api/suggest (gpt-oss-120b) for exactly the text typed before it; only the timing is scripted.
const S1 = [
  " Now I realize short bursts work better.",
  " In reality, consistency beats length.",
  " Actually, a focused hour is enough.",
];
const S2 = [
  " set aside a short block each morning and stick to it.",
  " focus on a single paragraph rather than a whole chapter.",
  " treat every writing session as a habit, not a marathon.",
];
const S3 = [" This habit has already improved my output.", " I find the momentum builds quickly each day."];
const S4 = [" usually enough to get the core ideas down.", " simple, but it really sharpens my focus."];

type Key = "up" | "down" | "tab" | "esc";
type Chunk = { id: number; text: string; ink?: boolean };
type Ghost = { id: number; text: string; dir: "up" | "down" | null };

const STOP = Symbol("stop");

export default function Demo() {
  const section = useRef<HTMLElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const inView = useInView(windowRef, { amount: 0.45 });

  // The window rises out of the band and settles flat as it scrolls into view.
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "start start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [120, 0]);
  const rotateX = useTransform(scrollYProgress, [0, 1], [14, 0]);

  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [ghost, setGhost] = useState<Ghost | null>(null);
  const [pressed, setPressed] = useState<Key | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!inView) return;
    let alive = true;
    let n = 0;
    let options: string[] = [];
    let selected = 0;

    const sleep = (ms: number) =>
      new Promise<void>((resolve, reject) => setTimeout(() => (alive ? resolve() : reject(STOP)), ms));

    async function type(text: string) {
      const id = ++n;
      setChunks((c) => [...c, { id, text: "" }]);
      for (let i = 1; i <= text.length; i++) {
        const ch = text[i - 1];
        await sleep(/[.,]/.test(ch) ? 260 : ch === " " ? 70 : 38 + Math.random() * 50);
        setChunks((c) => c.map((k) => (k.id === id ? { ...k, text: text.slice(0, i) } : k)));
      }
    }

    // Like the real editor: a short pause after typing stops, then the first suggestion fades in.
    async function suggest(list: string[]) {
      await sleep(550);
      options = list;
      selected = 0;
      setGhost({ id: ++n, text: list[0], dir: null });
    }

    async function press(key: Key) {
      setPressed(key);
      await sleep(140);
      setPressed(null);
      if (key === "down" || key === "up") {
        const delta = key === "down" ? 1 : -1;
        selected = (selected + delta + options.length) % options.length;
        setGhost({ id: ++n, text: options[selected], dir: key });
      } else if (key === "tab") {
        const text = options[selected];
        setGhost(null);
        setChunks((c) => [...c, { id: ++n, text, ink: true }]);
      } else {
        setGhost(null);
      }
    }

    async function play() {
      for (;;) {
        await sleep(0);
        setChunks([]);
        setGhost(null);
        setHidden(false);
        await sleep(700);

        await type("I used to think I needed a free afternoon to write.");
        await suggest(S1);
        await sleep(1500);
        await press("down");
        await sleep(1400);
        await press("tab");
        await sleep(900);

        await type(" So now I");
        await suggest(S2);
        await sleep(1300);
        await press("down");
        await sleep(1100);
        await press("up");
        await sleep(1000);
        await press("tab");
        await sleep(1000);

        await suggest(S3);
        await sleep(1500);
        await press("esc");
        await sleep(900);

        await type(" Some days it's");
        await suggest(S4);
        await sleep(1400);
        await press("tab");

        await sleep(3800);
        setHidden(true);
        await sleep(700);
      }
    }

    play().catch((e) => {
      if (e !== STOP) throw e;
    });
    return () => {
      alive = false;
    };
  }, [inView]);

  return (
    <section ref={section} data-intro="fade" className="landing-band relative px-4 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto max-w-3xl [perspective:1600px]">
        <motion.div
          ref={windowRef}
          style={{ scale, y, rotateX }}
          className="overflow-hidden rounded-2xl border bg-background shadow-[0_30px_80px_-20px_rgb(0_0_0/0.25)]"
        >
          {/* Title bar */}
          <div className="flex h-10 items-center gap-2 border-b px-4">
            <span className="size-3 rounded-full bg-foreground/10" />
            <span className="size-3 rounded-full bg-foreground/10" />
            <span className="size-3 rounded-full bg-foreground/10" />
            <span className="mx-auto pr-12 text-sm text-muted">New Entry</span>
          </div>

          <div className="flex h-[400px] sm:h-[440px]">
            {/* Writing surface */}
            <div className="flex min-w-0 flex-1 items-start justify-center px-6 pt-28 sm:px-16 sm:pt-32">
              <div
                className={`w-full max-w-xl transition-opacity duration-700 ease-in-out ${hidden ? "opacity-0" : "opacity-100"}`}
              >
                <p className="text-lg leading-7">
                  {chunks.map((c) => (
                    <span key={c.id} className={c.ink ? "accept-ink" : undefined}>
                      {c.text}
                    </span>
                  ))}
                  <span className="relative inline-block h-[1em] w-0 align-baseline">
                    <span className="caret-blink absolute top-[-0.15em] left-0 h-[1.3em] w-[1.5px] bg-foreground" />
                  </span>
                  {ghost && (
                    <span key={ghost.id} className="ghost-in" data-dir={ghost.dir ?? undefined} style={{ opacity: 0.5 }}>
                      {ghost.text}
                    </span>
                  )}
                </p>
                <div
                  className={`mt-3 flex items-center gap-2 transition-opacity duration-300 ${ghost ? "opacity-100" : "opacity-0"}`}
                >
                  <KbdGroup>
                    <DemoKey active={pressed === "up"}>↑</DemoKey>
                    <DemoKey active={pressed === "down"}>↓</DemoKey>
                  </KbdGroup>
                  <DemoKey active={pressed === "tab"}>Tab</DemoKey>
                  <DemoKey active={pressed === "esc"}>Esc</DemoKey>
                </div>
              </div>
            </div>

          </div>
        </motion.div>
      </div>
    </section>
  );
}

function DemoKey({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <Kbd
      className={`transition-all duration-150 ${active ? "scale-90 bg-foreground/15! text-foreground!" : ""}`}
    >
      {children}
    </Kbd>
  );
}
