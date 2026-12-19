import Link from "next/link";
import { Brand } from "@/components/Brand";

const paths = {
  person: "M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM3 22a9 8 0 0 1 18 0",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  mouse: "M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0ZM12 6v4",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z",
  bookmark: "M5 3h14v19l-7-5-7 5Z",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  campus: "M1 21h22M3 21V11h4m10 0h4v10M7 21V7l5-5 5 5v14M10 21v-5h4v5M10 8v1m4-1v1m-4 3v1m4-1v1",
  design: "M12 2 2 7v10l10 5 10-5V7L12 2Zm0 10v10M2 7l10 5 10-5",
  shop: "M2 3h3l3 13h11l3-9H6M9 20h.1m9 0h.1",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  bed: "M2 5v15m0-4h20v4M5 13V9h4v4m2 0V9h8a3 3 0 0 1 3 3v1H2",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function PlanHeader({ home, planner }: { home?: boolean; planner: string }) {
  return <header className="home-header">
    <Brand className="home-brand" />
    <nav className="home-nav" aria-label="Main navigation">
      <Link aria-current={home ? "page" : undefined} href="/">Home</Link>
      <Link aria-current={!home ? "location" : undefined} href="/halls">Residence Halls</Link>
      <Link href={planner} prefetch={false}>Planner</Link>
    </nav>
  </header>;
}

export function HallPhotoLink({ hall }: { hall: { id: string; name: string } }) {
  return <a className="hall-photo-link" href={`https://drf.umd.edu/facilities/residence-halls-communities/${hall.id}-hall`}
    target="_blank" rel="noreferrer" aria-label={`Exterior photo of ${hall.name} on the UMD website (opens in a new tab)`}>
    Exterior photo at UMD <span aria-hidden="true">↗</span>
  </a>;
}
