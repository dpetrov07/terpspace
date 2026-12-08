"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RoomViewer } from "@/components/RoomViewer";
import { residenceHalls, roomIndex, loadRoom } from "@/data/rooms";
import type { Room } from "@/data/room";

const initialRoom = roomIndex.find((room) => room.id === residenceHalls[0].featuredRoomId)!;

export default function Home() {
  const [roomId, setRoomId] = useState(initialRoom.id);
  const [loaded, setLoaded] = useState<Room | null>(null);
  useEffect(() => { let active = true; loadRoom(roomId).then(({ room }) => { if (active) setLoaded(room); }); return () => { active = false; }; }, [roomId]);
  const room = loaded?.id === roomId ? loaded : null;
  const selected = roomIndex.find((candidate) => candidate.id === roomId)!;
  const hall = residenceHalls.find((candidate) => candidate.rooms.some((item) => item.id === roomId))!;
  const floors = [...new Set(hall.rooms.map((candidate) => candidate.floor))].sort();
  const floor = selected.floor;
  const floorRooms = hall.rooms.filter((candidate) => candidate.floor === floor).sort((a, b) => a.number.localeCompare(b.number));
  const editorUrl = `/rooms?room=${encodeURIComponent(roomId)}`;

  return <main className="home-shell">
    <header className="home-header">
      <Link className="home-brand" href="/" aria-label="DormPlanner home"><span className="home-brand-icon" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M5 7v18m0-5h22v5M9 17V12h5a3 3 0 0 1 3 3v2m0 0v-5h7a3 3 0 0 1 3 3v2H5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span><span>DormPlanner</span></Link>
      <nav className="home-nav" aria-label="Main navigation"><span aria-current="page">Home</span><Link href={editorUrl}>Plan</Link></nav>
    </header>

    <div className="home-content">
      <section className="home-selection" aria-label="Choose a room">
        <div className="home-intro"><h1>Plan Your Dorm</h1><p>Select your room details to open your dorm in the planner.</p></div>
        <div className="home-steps">
          <div className="home-step">
            <span className="step-number">1</span>
            <label htmlFor="home-hall">Residence Hall</label>
            <div className="home-select-wrap"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 28V6l11-3 11 3v22H5ZM12 28v-7h8v7M10 10v3m6-3v3m6-3v3M10 16v2m12-2v2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" /></svg><select id="home-hall" value={hall.id} onChange={(event) => setRoomId(residenceHalls.find((candidate) => candidate.id === event.target.value)!.featuredRoomId)}>{residenceHalls.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select></div>
          </div>
          <div className="home-step">
            <span className="step-number">2</span>
            <label htmlFor="home-floor">Floor</label>
            <div className="home-select-wrap"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m3 11 13-7 13 7-13 7L3 11Zm0 6 13 7 13-7M3 23l13 7 13-7" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" /></svg><select id="home-floor" value={floor} onChange={(event) => setRoomId(hall.rooms.find((candidate) => candidate.floor === event.target.value)!.id)}>{floors.map((value) => <option key={value} value={value}>{value}{value === "1" ? "st" : value === "2" ? "nd" : value === "3" ? "rd" : "th"} Floor</option>)}</select></div>
          </div>
          <div className="home-step">
            <span className="step-number">3</span>
            <label htmlFor="home-room">Room Number</label>
            <div className="home-select-wrap"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M8 3h16v26H8V3Zm12 13h.01" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" /></svg><select id="home-room" value={roomId} onChange={(event) => setRoomId(event.target.value)}>{floorRooms.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.number}</option>)}</select></div>
          </div>
        </div>
        <Link className="home-start" href={editorUrl}>Start Planning <span aria-hidden="true">→</span></Link>
      </section>

      <section className="home-preview" aria-label={`3D preview of room ${selected.number}`}>
        {room && <RoomViewer room={room} selectedId={null} onSelect={() => {}} onMove={() => {}} readOnly />}
        <div className="home-preview-badge">{hall.name} · Floor {floor} · Room {selected.number}</div>
      </section>
    </div>
  </main>;
}
