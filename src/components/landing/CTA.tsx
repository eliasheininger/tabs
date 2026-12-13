"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CTA as BUTTON } from "@/components/landing/Hero";

// Closing call to action: a Baroque ceiling painting (public/ceiling.jpg, Unsplash) with
// just the button on it. A faint grain of light dots drifts over the whole panel at rest
// (smooth noise over time, flickering); on hover it gathers around the pointer, brightest
// right at it and fading out from there, trailing a little behind.
export default function CTA() {
  return (
    // Top padding: about the gap above the features row (the empty half screen under the pinned section).
    <section className="mx-auto w-full max-w-7xl px-6 pt-60 pb-24">
      <div className="relative flex h-[440px] items-center justify-center overflow-hidden rounded-xl bg-[url(/ceiling.jpg)] bg-cover bg-center px-6">
        <DotField />
        <Link href="/write" data-attr="start-writing-cta" className={`${BUTTON} relative bg-white! text-black! hover:bg-neutral-200!`}>
          Start writing
        </Link>
      </div>
    </section>
  );
}

const GAP = 7; // grid spacing, px: fine grain
const RADIUS = 320; // how far around the pointer the hover grain reaches, px
// How quickly the grain catches up with the pointer each frame: low, so it trails behind.
const FOLLOW = 0.06;
// Strength of the grain at rest (hover adds up to full strength near the pointer).
const IDLE = 0.5;

function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Smooth 2D value noise in [0, 1].
function noise(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function DotField() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    const panel = el?.parentElement;
    if (!el || !ctx || !panel) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let frame = 0;
    let hovering = false;
    let reveal = 0; // 0..1, eased toward hovering
    const target = { x: 0, y: 0 };
    const pointer = { x: 0, y: 0 }; // follows target softly
    const start = performance.now();

    const resize = () => {
      const r = el.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      w = r.width;
      h = r.height;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    function draw(now: number) {
      const t = still ? 0 : (now - start) / 1000;
      ctx!.clearRect(0, 0, w, h);
      // Light grain over the painting.
      ctx!.fillStyle = "#fff";
      const cols = Math.ceil(w / GAP);
      const rows = Math.ceil(h / GAP);

      for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
          const x = cx * GAP + GAP / 2;
          const y = cy * GAP + GAP / 2;
          // Drifting clusters, plus a per-dot flicker that re-rolls every so often.
          const f = noise(cx * 0.05 + t * 0.12, cy * 0.06 - t * 0.08) * 0.7 + noise(cx * 0.16 - t * 0.2, cy * 0.16 + 30) * 0.3;
          const grain = Math.min(1, Math.max(0, f - 0.22) * 1.9);
          const roll = hash(cx + Math.floor(t * 2 + hash(cx, cy) * 9), cy);
          const flicker = 0.45 + 0.55 * roll;

          // At rest: faint, only where the clusters are.
          let a = IDLE * grain * flicker;
          let near = 0;
          if (reveal > 0.002) {
            const d = Math.hypot(x - pointer.x, y - pointer.y);
            if (d < RADIUS) {
              // Strongest right at the pointer, fading out from there.
              near = (1 - d / RADIUS) ** 2.2 * reveal;
              a += near * (0.55 + 0.9 * grain) * flicker;
            }
          }
          if (a < 0.02) continue;
          ctx!.globalAlpha = Math.min(1, a);
          const size = 1.4 + 0.8 * near;
          ctx!.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
      ctx!.globalAlpha = 1;
    }

    let visible = false;
    const loop = (now: number) => {
      reveal += ((hovering ? 1 : 0) - reveal) * 0.05;
      pointer.x += (target.x - pointer.x) * FOLLOW;
      pointer.y += (target.y - pointer.y) * FOLLOW;
      draw(now);
      // Keeps going while on screen (the idle drift), except with reduced motion once the hover settles.
      const settled = still && Math.abs((hovering ? 1 : 0) - reveal) < 0.002;
      frame = visible && !settled ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      target.x = e.clientX - r.left;
      target.y = e.clientY - r.top;
      if (!hovering) {
        pointer.x = target.x;
        pointer.y = target.y;
      }
      hovering = true;
      kick();
    };
    const onLeave = () => {
      hovering = false;
      kick();
    };

    resize();
    const sizes = new ResizeObserver(resize);
    sizes.observe(el);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) kick();
    });
    seen.observe(el);
    panel.addEventListener("pointermove", onMove);
    panel.addEventListener("pointerleave", onLeave);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      seen.disconnect();
      panel.removeEventListener("pointermove", onMove);
      panel.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />;
}
