import Link from "next/link";

const paths = {
  hall: "M4 21V4h16v17H4Zm5 0v-5h6v5M8 8v1m4-1v1m4-1v1M8 12v1m4-1v1m4-1v1",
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
    <Link className="home-brand" href="/"><span className="home-brand-icon"><Icon name="bed" /></span>DormPlanner</Link>
    <nav className="home-nav" aria-label="Main navigation">
      <Link aria-current={home ? "page" : undefined} href="/">Home</Link>
      <Link aria-current={!home ? "location" : undefined} href="/halls">Residence Halls</Link>
      <Link href={planner} prefetch={false}>Planner</Link>
    </nav>
  </header>;
}

export function HallPhoto({ id }: { id: string }) {
  return <div className="hall-photo"><Icon name="hall" /><img loading="lazy" src={`/halls/${id}.jpg`} alt="" onError={event => { event.currentTarget.hidden = true; }} /></div>;
}
