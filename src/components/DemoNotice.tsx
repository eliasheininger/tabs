"use client";

import { X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { ICON_BUTTON } from "@/components/layout";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { track } from "@/lib/analytics";

// The deployed site is a shared demo (src/lib/demo.ts). Like a cookie banner, this says
// so once, bottom left, and stays closed after you dismiss it. Shown by the (app)
// layout only when the app runs on the demo tables.

const KEY = "tabs:demo-notice-dismissed";
const noop = () => () => {};

export default function DemoNotice() {
  // Hidden on the server and while hydrating; after that, only if not dismissed before.
  const dismissedBefore = useSyncExternalStore(
    noop,
    () => localStorage.getItem(KEY) === "1",
    () => true,
  );
  const [closed, setClosed] = useState(false);
  if (dismissedBefore || closed) return null;

  function dismiss() {
    localStorage.setItem(KEY, "1");
    setClosed(true);
    track("demo_notice_dismissed");
  }

  return (
    // Phones: full width above the theme button. Larger screens: a small card bottom left.
    <Card
      role="status"
      className="notice-in fixed inset-x-4 bottom-16 z-10 gap-0 py-4 sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-sm"
    >
      <CardHeader className="gap-1 px-4">
        <CardTitle className="font-medium leading-6">This is a demo</CardTitle>
        <CardDescription className="leading-5">
          These are my own notes and drafts. Write anything to try it; nothing is saved. Want the full app? Reach out.
        </CardDescription>
        <CardAction>
          <button type="button" aria-label="Dismiss" onClick={dismiss} className={`${ICON_BUTTON} -mt-1 -mr-1`}>
            <X className="size-4" />
          </button>
        </CardAction>
      </CardHeader>
    </Card>
  );
}
