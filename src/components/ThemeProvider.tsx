"use client";

import { ThemeProvider as NextThemes } from "next-themes";

// Light/dark via a `.dark` class on <html>; follows the system until toggled.
export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemes>
  );
}
