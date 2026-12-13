"use client";

import { useSyncExternalStore } from "react";
import { Kbd } from "@/components/ui/kbd";

// Phones have no Tab or arrow keys. On touch screens the key hints that sit under the
// suggestion on desktop become tappable keys in the same spot, a bit bigger and named
// for what they do (↑ ↓ Accept Decline). Tapping the grey text also accepts.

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

type Props = {
  onPrev: () => void;
  onNext: () => void;
  onAccept: () => void;
  onDismiss: () => void;
};

export default function TouchKeys({ onPrev, onNext, onAccept, onDismiss }: Props) {
  return (
    <div className="flex items-center gap-2">
      <Key label="Previous suggestion" onPress={onPrev}>↑</Key>
      <Key label="Next suggestion" onPress={onNext}>↓</Key>
      <Key label="Accept suggestion" onPress={onAccept} primary>Accept</Key>
      <Key label="Decline suggestion" onPress={onDismiss}>Decline</Key>
    </div>
  );
}

// A Kbd you can press: the desktop hint, a bit larger and in the text color. Accept,
// the main action, is the one solid key (black on light, inverted in dark mode).
function Key({
  label,
  onPress,
  primary = false,
  children,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  children: React.ReactNode;
}) {
  const color = primary
    ? "bg-foreground! text-background! group-active:bg-foreground/80!"
    : "text-foreground! group-active:bg-foreground/[0.12]";
  return (
    <button
      type="button"
      aria-label={label}
      // Never take focus from the editor, or the phone keyboard would close.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onPress}
      className="group"
    >
      <Kbd className={`h-8 min-w-8 px-2.5 text-sm transition-[background-color,scale] duration-150 group-active:scale-[0.94] ${color}`}>
        {children}
      </Kbd>
    </button>
  );
}
