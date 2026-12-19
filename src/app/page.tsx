"use client";

import { BetaLinks } from "@/components/BetaLinks";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/PlanHeader";
import { residenceHalls } from "@/data/rooms";
import "./home.css";

const HomeRoom = dynamic(() => import("@/components/HomeRoom"), { ssr: false, loading: () => <span className="tour-loading" role="status">Loading the 3D tour…</span> });
const example = residenceHalls[0].featuredRoomId;
const planner = `/rooms?example=${example}`;
const introKey = "dormplanner:entered";
type Panel = "How It Works" | "My Rooms";

class SceneBoundary extends Component<{ children: ReactNode; failed: () => void }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch() { this.props.failed(); }
  render() { return this.state.error ? null : this.props.children; }
}

function HomePanel({ title, close }: { title: Panel; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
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
    {title === "How It Works" ? <ol>
      <li>Choose a residence hall and a sample room type.</li>
      <li>Drag furniture to arrange it. In first-person view, drag to look around and use WASD on a keyboard to walk.</li>
      <li>Save your layout on this device and reopen it from My Rooms.</li>
    </ol> : saved.length ? saved.map(item => <Link key={item.href} className="tour-saved" href={item.href}>{item.label} <Icon name="arrow" /></Link>) : <p>No layouts saved on this device yet.</p>}
    <Link className="tour-action" href={planner} prefetch={false}>Open Sample Planner <Icon name="arrow" /></Link>
  </dialog>;
}

export default function Home() {
  const [intro, setIntro] = useState<boolean>();
  const [reset, setReset] = useState(0);
  const [panel, setPanel] = useState<Panel>();
  const [failed, setFailed] = useState(false);
  const enter = useCallback(() => {
    setIntro(false);
    try { sessionStorage.setItem(introKey, "1"); } catch {}
  }, []);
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
  return <main className={intro === false ? "tour entered" : "tour"}>
    <div className="tour-scene">
      {intro !== undefined && <SceneBoundary failed={() => { setFailed(true); enter(); }}>
        <HomeRoom id={example} intro={intro} onEnter={enter} reset={reset} />
      </SceneBoundary>}
    </div>
    <header>
      <Brand className="tour-brand" onClick={() => setReset(n => n + 1)} />
      <nav aria-label="Main navigation" inert={intro !== false}>
        <Link href="/halls">Explore Halls</Link>
        <button onClick={() => setPanel("How It Works")}>How It Works</button>
        <button className="tour-rooms" onClick={() => setPanel("My Rooms")}><Icon name="bookmark" />My Rooms</button>
      </nav>
    </header>
    {intro !== false && <button className="tour-skip" onClick={enter}>Skip intro <Icon name="arrow" /></button>}
    <section className="tour-copy" inert={intro !== false}>
      <div>University of Maryland · Unofficial</div>
      <h1>Your dorm.<br />Your space.<br /><span>Your way.</span></h1>
      <p>Try a sample dorm room, arrange furniture, and plan your space before move-in.</p>
      <Link className="tour-action" href="/halls">Explore Residence Halls <Icon name="arrow" /></Link>
    </section>
    <footer inert={intro !== false}>
      <BetaLinks context={residenceHalls[0].name + " · Home tour"} />
      {failed ? <span>3D preview unavailable</span> : <span className="tour-hint"><Icon name="mouse" />Drag to look around</span>}
    </footer>
    {panel && <HomePanel title={panel} close={() => setPanel(undefined)} />}
  </main>;
}
