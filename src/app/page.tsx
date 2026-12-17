"use client";

import Link from "next/link";
import { Icon, PlanHeader } from "@/components/PlanHeader";
import { RoomPreview, usePreview } from "@/components/RoomPreview";
import { residenceHalls } from "@/data/rooms";

const hall = residenceHalls[0];
const highlights = [
  ["hall", "Find Your Dorm", "Browse residence halls or look up your room by number."],
  ["design", "Design Your Space", "Move furniture around and save your favorite layout."],
  ["shop", "Shop for Furniture", "Try real products in your room before you buy."],
] as const;

export default function Home() {
  const room = usePreview(hall.featuredRoomId);
  return <main className="home-shell">
    <PlanHeader home planner={`/rooms?example=${hall.featuredRoomId}`} />
    <div className="landing">
      <div className="hero">
        <section>
          <span className="campus"><Icon name="hall" />University of Maryland</span>
          <h1>Plan Your<br />UMD Dorm</h1>
          <p>Explore residence halls, preview your room in 3D, and plan your space before move-in.</p>
          <Link className="home-start" href="/halls">Explore Residence Halls <span aria-hidden="true">→</span></Link>
        </section>
        <RoomPreview room={room} label={`${hall.name} · Sample layout`} />
      </div>
      <div className="highlights">
        {highlights.map(([icon, title, text]) => <section key={icon}>
          <span><Icon name={icon} /></span><div><h2>{title}</h2><p>{text}</p></div>
        </section>)}
      </div>
    </div>
  </main>;
}
