"use client";

import { track } from "@/lib/analytics";
import Link from "next/link";
import { useEffect, useState } from "react";
import { HallPhoto } from "@/components/HallPhoto";
import { Icon, PlanHeader } from "@/components/PlanHeader";
import { residenceHalls } from "@catalog";

export default function Halls() {
  const [query, setQuery] = useState("");
  const matches = residenceHalls.filter(hall => hall.name.toLowerCase().replaceAll("-", " ").includes(query.trim().toLowerCase().replaceAll("-", " ")));
  useEffect(() => {
    if (!query.trim()) return;
    const timer = setTimeout(() => track("hall_search", { results: matches.length }), 650);
    return () => clearTimeout(timer);
  }, [query, matches.length]);
  return <main className="home-shell">
    <PlanHeader planner={`/rooms?example=${residenceHalls[0].featuredRoomId}`} />
    <section className="hall-directory">
      <h1>Residence Halls</h1>
      <label className="hall-search"><Icon name="search" /><input type="search" aria-label="Search residence halls" placeholder="Search residence halls…" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="hall-grid">
        {matches.map(hall => <Link key={hall.id} href={`/halls/${hall.id}`} onClick={() => track("hall_select", { hall: hall.id, searched: !!query.trim() })} className="hall-card" prefetch={false}>
          <HallPhoto hall={hall} decorative />
          <div className="hall-card-label">
            <h2>{hall.name}</h2>
            <span aria-hidden="true">→</span>
          </div>
        </Link>)}
      </div>
      {!matches.length && <p role="status">No halls found. Try a shorter name.</p>}
    </section>
  </main>;
}
