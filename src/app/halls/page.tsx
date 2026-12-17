"use client";

import Link from "next/link";
import { useState } from "react";
import { HallPhoto, Icon, PlanHeader } from "@/components/PlanHeader";
import index from "../../../public/room-data/index.json";

export default function Halls() {
  const [query, setQuery] = useState("");
  const matches = index.buildings.filter(hall => hall.name.toLowerCase().replaceAll("-", " ").includes(query.trim().toLowerCase().replaceAll("-", " ")));
  return <main className="home-shell">
    <PlanHeader planner={`/rooms?example=${index.buildings[0].featuredRoomId}`} />
    <section className="hall-directory">
      <h1>Select a Residence Hall</h1>
      <p>Choose a building to explore room types or find your exact room.</p>
      <label className="hall-search"><Icon name="search" /><input type="search" aria-label="Search residence halls" placeholder="Search residence halls…" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <div className="hall-grid">
        {matches.map(hall => <Link key={hall.id} href={`/halls/${hall.id}`} className="hall-card" prefetch={false}>
          <HallPhoto id={hall.id} />
          <div><h2>{hall.name}</h2><p>{hall.rooms.length} rooms · {new Set(hall.rooms.map(room => room.floor)).size} floors</p></div>
          <span aria-hidden="true">→</span>
        </Link>)}
      </div>
      {!matches.length && <p role="status">No halls found. Try a shorter name.</p>}
      <small>Photos from <a href="https://reslife.umd.edu/explore-halls/residence-halls/heritage-community">UMD Resident Life</a></small>
    </section>
  </main>;
}
