"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

// Phones have no Tab or arrow keys. On touch screens the same ↑ ↓ Tab Esc keys the
// desktop shows as hints become tappable, in a row that rides just above the on-screen
// keyboard (like the iOS suggestion strip). Tapping the grey text also accepts.

const COARSE = "(pointer: coarse)";

/** True on touch-first devices (phones, tablets). */
export function useTouch(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(COARSE);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(COARSE).matches,
    () => false,
  );
}

// Distance from the bottom of the layout viewport to the top of the keyboard. iOS
// keeps fixed elements behind the keyboard, so follow the visual viewport instead.
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return inset;
}

type Props = {
  visible: boolean;
  onPrev: () => void;
  onNext: () => void;
  onAccept: () => void;
  onDismiss: () => void;
};

export default function TouchBar({ visible, onPrev, onNext, onAccept, onDismiss }: Props) {
  const inset = useKeyboardInset();
  // Portal: the editor box gets transformed for its line-glide animation, which would
  // pin a fixed child to the box instead of the screen.
  return createPortal(
    <div
      className={`fixed inset-x-0 z-20 bg-background px-4 py-2 transition-opacity duration-200 ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
      style={{ bottom: inset }}
      aria-hidden={!visible}
    >
      {/* Same look and layout as the desktop key hints (Editor.tsx KeyHints), bigger to tap,
          and named for what they do: phones have no Tab or Esc. Bottom right, under the thumb. */}
      <div className="flex items-center justify-end gap-1">
        <KbdGroup className="gap-0">
          <Key label="Previous suggestion" onPress={onPrev}>↑</Key>
          <Key label="Next suggestion" onPress={onNext}>↓</Key>
        </KbdGroup>
        <Key label="Accept suggestion" onPress={onAccept}>Accept</Key>
        <Key label="Decline suggestion" onPress={onDismiss}>Decline</Key>
      </div>
    </div>,
    document.body,
  );
}

// A Kbd that you can press: the same grey key, larger and in the text color so it
// reads as tappable, with a 44px-ish hit area around it.
function Key({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      // Never take focus from the editor, or the phone keyboard would close.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
      className="group p-1.5"
    >
      <Kbd className="h-8 min-w-8 px-2.5 text-sm text-foreground! transition-[background-color,scale] duration-150 group-active:scale-[0.94] group-active:bg-foreground/[0.12]">
        {children}
      </Kbd>
    </button>
  );
}
