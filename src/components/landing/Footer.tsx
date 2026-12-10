import Link from "next/link";
import Mark from "@/components/landing/Mark";

export const REPO = "https://github.com/eliasheininger/tabs";

const LINK = "transition-colors duration-150 hover:text-foreground";

// Bottom of the landing page: the mark, then where to read more.
export default function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-6 pt-10 pb-16 text-muted">
      <Link href="/" aria-label="Home" className="flex items-center">
        <Mark className="h-4 w-auto" />
      </Link>
      <nav className="flex gap-6 text-sm">
        <Link href="/changelog" data-attr="footer-changelog" className={LINK}>
          Changelog
        </Link>
        <a href={REPO} data-attr="footer-github" className={LINK}>
          GitHub
        </a>
        <a href={`${REPO}/blob/main/LICENSE`} className={LINK}>
          AGPL-3.0
        </a>
      </nav>
    </footer>
  );
}
