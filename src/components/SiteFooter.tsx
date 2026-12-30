import Link from "next/link";

export function SiteFooter() {
  return <footer className="site-footer">
    <nav aria-label="Site information" className="site-links">
      <Link href="/about">About</Link>
      <a href="/THIRD-PARTY-NOTICES.txt" target="_blank" rel="noopener" aria-label="Asset credits and licenses">Credits</a>
    </nav>
  </footer>;
}
