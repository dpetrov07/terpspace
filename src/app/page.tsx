"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/PlanHeader";
import type { View } from "@/components/RoomViewer";
import { residenceHalls } from "@/data/rooms";
import "./home.css";

const HomeRoom = dynamic(() => import("@/components/HomeRoom"), { ssr: false });
const example = "pyon-chen-4136-outline";
const planner = `/rooms?example=${example}`;
const introKey = "dormplanner:entered";
type Panel = "Find My Room" | "How It Works" | "My Rooms";

class SceneBoundary extends Component<{ children: ReactNode; failed: () => void }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch() { this.props.failed(); }
  render() { return this.state.error ? null : this.props.children; }
}

function HomePanel({ title, close }: { title: Panel; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [hall, setHall] = useState(residenceHalls[0]);
  const [room, setRoom] = useState("");
  const [saved] = useState(() => {
    if (title !== "My Rooms") return [];
    try {
      const keys = new Set(Object.keys(localStorage));
      return residenceHalls.flatMap(h => h.rooms.flatMap(r => ["room", "example"].flatMap(type =>
        keys.has(`umd-room-layout:v1:${type === "example" ? "example:" : ""}${r.id}`)
          ? [{ href: `/rooms?${type}=${r.id}`, label: `${h.name} · ${type === "room" ? r.number : "Sample " + r.number}` }] : [])));
    } catch { return []; }
  });
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="tour-panel" onClose={close} aria-labelledby="panel-title">
    <button className="tour-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
    <h2 id="panel-title">{title}</h2>
    {title === "Find My Room" ? <>
      <label>Residence hall<select value={hall.id} onChange={event => {
        setHall(residenceHalls.find(h => h.id === event.target.value)!);
        setRoom("");
      }}>{residenceHalls.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
      <label>Room number<select value={room} onChange={event => setRoom(event.target.value)}>
        <option value="">Choose a room</option>
        {[...hall.rooms].sort((a,b) => a.number.localeCompare(b.number, "en", { numeric: true })).map(r =>
          <option key={r.id} value={r.id}>{r.number}</option>)}
      </select></label>
      <Link className="tour-action" href={`/halls/${hall.id}${room ? "?room=" + room : ""}`}>{room ? "Preview Room" : "Explore Hall"} <Icon name="arrow" /></Link>
    </> : <>
      {title === "How It Works" ? <ol>
        <li>Choose your residence hall and room number, or try a sample room.</li>
        <li>Drag furniture to arrange it. Switch to first-person to walk through your layout with WASD.</li>
        <li>Save your layout on this device and reopen it from My Rooms.</li>
      </ol> : saved.length ? saved.map(item => <Link key={item.href} className="tour-saved" href={item.href}>{item.label} <Icon name="arrow" /></Link>) : <p>No layouts saved on this device yet.</p>}
      <Link className="tour-action" href={planner} prefetch={false}>Open Sample Planner <Icon name="arrow" /></Link>
    </>}
  </dialog>;
}

export default function Home() {
  const [intro, setIntro] = useState<boolean>();
  const [evening, setEvening] = useState(false);
  const [exploring, setExploring] = useState(false);
  const [view, setView] = useState<View>("walk");
  const [reset, setReset] = useState(0);
  const [panel, setPanel] = useState<Panel>();
  const [failed, setFailed] = useState(false);
  const enter = useCallback(() => {
    setIntro(false);
    try { sessionStorage.setItem(introKey, "1"); } catch {}
  }, []);
  const explore = useCallback(() => setExploring(true), []);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let seen = false;
    try { seen = !!sessionStorage.getItem(introKey); } catch {}
    if (motion.matches || seen) enter();
    else setIntro(true);
    const change = () => { if (motion.matches) enter(); };
    motion.addEventListener("change", change);
    return () => motion.removeEventListener("change", change);
  }, [enter]);
  function resetTour() {
    setView("walk");
    setExploring(false);
    setReset(n => n + 1);
  }
  return <main className={`tour${intro === false ? " entered" : ""}${exploring ? " exploring" : ""}`}>
    <div className="tour-scene">
      {intro !== undefined && <SceneBoundary failed={() => { setFailed(true); enter(); }}>
        <HomeRoom id={example} intro={intro} onEnter={enter} onExplore={explore} evening={evening} view={view} reset={reset} />
      </SceneBoundary>}
    </div>
    <header>
      <Link className="tour-brand" href="/" onClick={resetTour}><span><Icon name="bed" /></span>DormPlanner</Link>
      <nav aria-label="Main navigation" inert={intro !== false}>
        <Link href="/halls">Explore Halls</Link>
        <button onClick={() => setPanel("How It Works")}>How It Works</button>
        <button className="tour-rooms" onClick={() => setPanel("My Rooms")}><Icon name="bookmark" />My Rooms</button>
      </nav>
    </header>
    {intro !== false && <button className="tour-skip" onClick={enter}>Skip intro <Icon name="arrow" /></button>}
    <section className="tour-copy" inert={intro !== false || exploring}>
      <div><Icon name="campus" /> University of Maryland</div>
      <h1>Your dorm.<br />Your space.<br /><span>Your way.</span></h1>
      <p>Explore your exact UMD dorm room, arrange furniture, and plan your space before move-in.</p>
      <div className="tour-actions">
        <button className="tour-action" onClick={() => setPanel("Find My Room")}>Find My Room <Icon name="arrow" /></button>
        <Link href="/halls">Explore Residence Halls <span aria-hidden="true">›</span></Link>
      </div>
    </section>
    <footer inert={intro !== false}>
      {failed ? <span>3D preview unavailable</span> : <>
        {exploring ? <button className="tour-return" onClick={resetTour}>← Back to home</button>
          : <Link href={planner} prefetch={false} title="Open this room in the planner"><Icon name="pin" /> Pyon-Chen Hall · Double</Link>}
        <span className="tour-hint"><Icon name="mouse" />{exploring && view === "walk" ? "WASD to move" : view === "top" ? "Scroll to zoom" : "Drag to look around"}</span>
        <div className="tour-tools">
          <label><Icon name={evening ? "moon" : "sun"} />{evening ? "Evening" : "Lighting"}⌄
            <select aria-label="Lighting" value={evening ? "evening" : "day"} onChange={e => setEvening(e.target.value === "evening")}>
              <option value="day">Daylight</option><option value="evening">Cozy evening</option>
            </select>
          </label>
          <label><Icon name={view === "walk" ? "person" : "design"} />{view === "walk" ? "First-person" : view === "top" ? "Top-down" : "Orbit"}
            <select aria-label="Camera view" value={view} onChange={e => { setView(e.target.value as View); explore(); }}>
              <option value="walk">First-person</option><option value="perspective">Orbit</option><option value="top">Top-down</option>
            </select>
          </label>
        </div>
      </>}
    </footer>
    {panel && <HomePanel title={panel} close={() => setPanel(undefined)} />}
  </main>;
}
