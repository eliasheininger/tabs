import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import ScrollFades from "@/components/ScrollFades";
import ThemeProvider from "@/components/ThemeProvider";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ghostwriter",
  description: "A minimal writing surface with tab-to-accept suggestions that learn from you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning // next-themes sets the theme class before React hydrates
    >
      <body className="min-h-full flex flex-col overflow-x-clip font-sans">
        <ThemeProvider>
          {children}
          {/* Reads the pathname, which /write/[id] only knows at request time. */}
          <Suspense fallback={null}>
            <ScrollFades />
          </Suspense>
          <ThemeToggle />
        </ThemeProvider>
      </body>
    </html>
  );
}
