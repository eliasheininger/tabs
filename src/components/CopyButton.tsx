"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { ICON_BUTTON } from "@/components/layout";
import { copyText } from "@/lib/clipboard";

// shadcn-style outline icon button: copies the document, shows a check briefly.
export default function CopyButton({ getText }: { getText: () => string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!(await copyText(getText()))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : "Copy"}
      title={copied ? "Copied" : "Copy"}
      className={ICON_BUTTON}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}
