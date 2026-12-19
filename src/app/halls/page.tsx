"use client";

import { BetaLinks, Disclaimer } from "@/components/BetaLinks";
import Link from "next/link";
import { useState } from "react";
import { HallPhoto, Icon, PlanHeader } from "@/components/PlanHeader";
import { residenceHalls } from "@/data/rooms";

export default function Halls() {
  const [query, setQuery] = useState("");
  const matches = residenceHalls.filter(hall => hall.name.toLowerCase().replaceAll("-", " ").includes(query.trim().toLowerCase().replaceAll("-", " ")));
  return <main className="home-shell">
    <PlanHeader planner={`/rooms?example=${residenceHalls[0].featuredRoomId}`} />
    <section className="hall-directory">
      <h1>Select a Residence Hall</h1>
      <p>Choose a building to explore room types.</p>
      <label className="hall-search"><Icon name="search" /><input type="search" aria-label="Search residence halls" placeholder="Search residence halls…" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="hall-grid">
        {matches.map(hall => <Link key={hall.id} href={`/halls/${hall.id}`} className="hall-card" prefetch={false}>
          <HallPhoto />
          <div><h2>{hall.name}</h2><p>Single and double examples</p></div>
          <span aria-hidden="true">→</span>
        </Link>)}
      </div>
      {!matches.length && <p role="status">No halls found. Try a shorter name.</p>}
      <footer><Disclaimer /><BetaLinks /></footer>
    </section>
  </main>;
}
