import { track } from "@/lib/analytics";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/Brand";

const paths = {
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "M5 5l14 14M19 5 5 19",
  person: "M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM3 22a9 8 0 0 1 18 0",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  mouse: "M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0ZM12 6v4",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  moon: "M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z",
  bookmark: "M5 3h14v19l-7-5-7 5Z",
  arrow: "M3 12h18m-7-7 7 7-7 7",
  campus: "M1 21h22M3 21V11h4m10 0h4v10M7 21V7l5-5 5 5v14M10 21v-5h4v5M10 8v1m4-1v1m-4 3v1m4-1v1",
  design: "M12 2 2 7v10l10 5 10-5V7L12 2Zm0 10v10M2 7l10 5 10-5",
  list: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 9h1m4 0h5M7 15h1m4 0h5",
  copy: "M9 8h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM17 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  bed: "M2 5v15m0-4h20v4M5 13V9h4v4m2 0V9h8a3 3 0 0 1 3 3v1H2",
  add: "M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2ZM8 12h8m-4-4v8",
  sparkles: "M10 3c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7Zm9 11v6m-3-3h6",
  tag: "M3 12 12 3h8l1 1v8l-9 9-9-9Zm13-5h.1",
  store: "M3 10l2-6h14l2 6M3 10h18M4 10v10h16V10m-11 10v-6h6v6",
  external: "M13 4h7v7m0-7-9 9m6 0v7H4V7h7",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function PlanHeader({ home, planner, backHref }: { home?: boolean; planner: string; backHref?: string }) {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return <header ref={header} className="home-header" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === "Escape" && open) {
      setOpen(false);
      toggle.current?.focus();
    }
  }}>
    <Brand className="home-brand" />
    {!backHref && <button ref={toggle} type="button" className="hall-menu" aria-label="Navigation menu"
      aria-controls="plan-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Icon name={open ? "close" : "menu"} />
    </button>}
    <nav id="plan-navigation" className="home-nav" aria-label="Main navigation" data-open={open} onClick={() => setOpen(false)}>
      <Link aria-current={home ? "page" : undefined} href="/" onClick={() => track("navigation", { target: "home" })}>Home</Link>
      <Link aria-current={!home ? "location" : undefined} href="/halls" onClick={() => track("navigation", { target: "halls" })}>Residence Halls</Link>
      <Link href={planner} onClick={() => track("editor_launch", { source: "planner" })} prefetch={false}>Planner</Link>
    </nav>
    {backHref && <Link className="page-back" href={backHref} onClick={() => track("navigation", { target: "back" })}><span aria-hidden="true">←</span> Back</Link>}
  </header>;
}
