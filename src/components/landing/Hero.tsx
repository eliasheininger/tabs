import Link from "next/link";
import Mark from "@/components/landing/Mark";

// Pill button. Hover shifts to a solid grey (never fades); pressing scales it down a touch
// (quick ease-out on scale and colour only, Emil Kowalski style).
export const CTA =
  "inline-flex items-center rounded-full bg-foreground px-5 py-2.5 text-base font-medium text-background transition-[background-color,scale] duration-150 ease-out select-none hover:bg-[color-mix(in_oklab,var(--foreground)_78%,var(--background))] active:scale-[0.97]";

export function Header() {
  return (
    <header data-intro="fade" className="fixed inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-5">
      <Link href="/" aria-label="Home" className="flex items-center">
        <Mark className="h-5 w-auto" />
      </Link>
      <nav className="flex items-center gap-6">
        <Link
          href="/changelog"
          data-attr="changelog-header"
          className="text-sm text-muted transition-colors duration-150 hover:text-foreground"
        >
          Changelog
        </Link>
        <Link href="/write" data-attr="start-writing-header" className={`${CTA} px-4! py-2! text-sm!`}>
          Start writing
        </Link>
      </nav>
    </header>
  );
}

export default function Hero() {
  return (
    <section className="flex flex-col items-center px-6 pt-44 pb-28 text-center sm:pt-52">
      <span data-intro="mark" className="mb-8 inline-flex">
        <Mark blink className="h-10 w-auto" />
      </span>
      <h1 data-intro="fade" className="text-5xl leading-[1.05] font-medium tracking-tight text-balance sm:text-6xl">
        AI that writes in
        <br />
        your own voice
      </h1>
      <p data-intro="fade" className="mt-6 max-w-xl text-lg text-balance text-muted">
        Press Tab to finish your sentence. It learns from everything you write and keep, so the suggestions sound more
        like you every day.
      </p>
      <Link data-intro="fade" data-attr="start-writing-hero" href="/write" className={`${CTA} mt-10`}>
        Start writing
      </Link>
    </section>
  );
}
