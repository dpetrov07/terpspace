"use client";

import Link from "next/link";
import { RoomViewer } from "@/components/RoomViewer";
import { rooms } from "@/data/rooms";

const previewRoom = rooms.find((room) => room.plan?.roomNumber === "2136") ?? rooms[0];

export default function Home() {
  return <main className="landing-page">
    <header className="app-header"><Link className="brand" href="/" aria-label="Maryland Room Planner home"><span className="brand-mark">M</span><span>Maryland <strong>Room Planner</strong></span></Link><span className="header-context">Pyon-Chen Hall</span></header>
    <section className="landing-intro"><div><p className="section-label">Pyon-Chen Hall</p><h1>See the room before move-in.</h1><p>Explore plan-based 3D rooms, move furniture, and save a layout that works for you.</p><Link className="explore-link" href="/rooms">Explore Rooms <span aria-hidden="true">↗</span></Link></div><p className="landing-count"><strong>{rooms.length}</strong> bedroom candidates<br />ready to explore</p></section>
    <section className="landing-preview" aria-label="Preview of room 2136"><RoomViewer room={previewRoom} selectedId={null} onSelect={() => {}} onMove={() => {}} readOnly /><div className="preview-caption"><span>Room 2136 preview</span><span>Drag to look around</span></div></section>
    <p className="landing-note">Models use scaled floor plans. Room use and furniture assignments are not officially confirmed.</p>
  </main>;
}
