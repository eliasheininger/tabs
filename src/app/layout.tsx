import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ProgressiveBlur } from "@/components/ui/skiper-ui/skiper41";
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
    >
      <body className="min-h-full flex flex-col overflow-x-clip font-sans">
        {children}
        {/* Text softly blurs out under the top and bottom edges as it scrolls (Skiper UI). */}
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[5]">
          <ProgressiveBlur position="top" backgroundColor="var(--background)" height="200px" solidUntil="0%" />
          <ProgressiveBlur position="bottom" backgroundColor="var(--background)" height="200px" solidUntil="0%" />
        </div>
      </body>
    </html>
  );
}
