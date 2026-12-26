"use client";

import { track } from "@/lib/analytics";
import Link from "next/link";
import { Brand } from "@/components/Brand";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/PlanHeader";
import { residenceHalls } from "@catalog";
import "./home.css";

const example = residenceHalls[0].featuredRoomId;
const planner = `/rooms?example=${example}`;
const introKey = "terpspace:entered";
const startupTimeout = 10000;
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
          ? [{ hall: h.id, href: `/rooms?${type}=${r.id}`, label: `${h.name} · ${r.number}` }] : [])));
    } catch { return []; }
  });
  useEffect(() => { dialog.current?.showModal();
    track("home_panel", { panel: title, saved: title === "My Rooms" ? saved.length : undefined }); }, []);
  return <dialog ref={dialog} className="tour-panel" onClose={close} aria-labelledby="panel-title">
    <button className="tour-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
    <h2 id="panel-title">{title}</h2>
    {title === "How It Works" ? <ol>
      <li>Choose a hall and room type.</li>
      <li>Select furniture, then drag it to arrange it. In first-person view, drag to look around and use the direction buttons or WASD to walk.</li>
      <li>Save your layout on this device and reopen it from My Rooms.</li>
    </ol> : saved.length ? saved.map(item => <Link key={item.href} className="tour-saved" href={item.href} onClick={() => {
      track("saved_room_open", { hall: item.hall });
      track("editor_launch", { source: "saved", hall: item.hall });
    }}>{item.label} <Icon name="arrow" /></Link>) : <p>Save a layout in the planner to see it here in this browser.</p>}
    <Link className="tour-action" href={planner} onClick={() => track("editor_launch", { source: "planner" })} prefetch={false}>Open Planner <Icon name="arrow" /></Link>
  </dialog>;
}

export default function Home() {
  const [intro, setIntro] = useState<boolean>();
  const [reset, setReset] = useState(0);
  const [panel, setPanel] = useState<Panel>();
  const [menu, setMenu] = useState(false);
  const [Scene, setScene] = useState<typeof import("@/components/HomeRoom").default>();
  const [phase, setPhase] = useState<"loading" | "live" | "fading" | "fallback">("loading");
  const deadline = useRef(0);
  const reason = useRef<"timeout" | "performance" | "webgl" | "load">("load");
  const fail = useCallback(() => setPhase("fallback"), []);
  useEffect(() => { track("home_visit", {}); }, []);
  useEffect(() => {
    if (phase === "live") track("tour_ready", {});
    if (phase === "fallback") track("tour_fallback", { reason: reason.current });
  }, [phase]);
  const fadeToFallback = useCallback(() => {
    reason.current = "performance";
    setPhase(current => current === "live" ? "fading" : "fallback");
  }, []);
  const onReady = useCallback(() => {
    const next = performance.now() >= deadline.current ? "fallback" : "live";
    if (next === "fallback") reason.current = "timeout";
    setPhase(current => current === "loading" ? next : current);
  }, []);
  const entered = useRef(false);
  const enter = useCallback((outcome: "completed" | "skipped" | "bypassed" = "completed") => {
    if (entered.current) return;
    entered.current = true;
    track("intro", { outcome });
    setIntro(false);
    try { sessionStorage.setItem(introKey, "1"); } catch {}
  }, []);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let seen = false;
    try { seen = !!(sessionStorage.getItem(introKey) ?? sessionStorage.getItem("dormplanner:entered")); } catch {}
    if (motion.matches || seen) enter("bypassed");
    else setIntro(true);
    const change = () => { if (motion.matches) enter("bypassed"); };
    motion.addEventListener("change", change);
    return () => motion.removeEventListener("change", change);
  }, [enter]);
  useEffect(() => {
    if (phase === "fading") {
      const timeout = setTimeout(fail, 450);
      return () => clearTimeout(timeout);
    }
    if (phase !== "loading") return;
    let active = true;
    deadline.current = performance.now() + startupTimeout;
    reason.current = "load";
    const timeout = setTimeout(() => { reason.current = "timeout"; fail(); }, startupTimeout);
    if (typeof WebGL2RenderingContext === "undefined") { reason.current = "webgl"; fail(); }
    else import("@/components/HomeRoom").then(module => {
      if (active) setScene(() => module.default);
    }, () => { if (active) fail(); });
    return () => { active = false; clearTimeout(timeout); };
  }, [phase, fail]);
  return <main className="tour">
    <div className="tour-scene" data-phase={phase}>
      <img className="tour-still" src="/dorm.webp" alt="" />
      {Scene && phase !== "fallback" && intro !== undefined && <SceneBoundary failed={fail}>
        <Scene onReady={onReady} onFallback={fadeToFallback} playing={phase === "live"}
          id={example} intro={intro} onEnter={enter} reset={reset} />
      </SceneBoundary>}
    </div>
    {phase === "loading" && <span className="tour-loading" role="status" aria-label="Loading 3D tour" />}
    <header onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false);
    }} onKeyDown={event => {
      if (event.key === "Escape" && menu) {
        event.currentTarget.querySelector<HTMLButtonElement>(".tour-menu")?.focus();
        setMenu(false);
      }
    }}>
      <Brand className="tour-brand" onClick={() => setReset(n => n + 1)} />
      <button className="tour-menu" aria-label="Navigation menu" aria-expanded={menu} aria-controls="tour-nav"
        onClick={() => setMenu(!menu)}>{menu ? "×" : "☰"}</button>
      <nav id="tour-nav" aria-label="Main navigation" data-open={menu} onClick={() => setMenu(false)}>
        <Link href="/halls" onClick={() => track("navigation", { target: "halls" })}>Explore Halls</Link>
        <button onClick={() => setPanel("How It Works")}>How It Works</button>
        <button className="tour-rooms" onClick={() => setPanel("My Rooms")}><Icon name="bookmark" />My Rooms</button>
      </nav>
    </header>
    {phase === "live" && intro && <button className="tour-skip" onClick={() => enter("skipped")}>Skip intro <Icon name="arrow" /></button>}
    <section className="tour-copy">
      <h1>Your dorm.<br />Your space.<br /><span>Your way.</span></h1>
      <p>Plan your UMD dorm room in 3D before move-in.</p>
      <Link className="tour-action" href="/halls" onClick={() => track("navigation", { target: "halls" })}>Explore Residence Halls <Icon name="arrow" /></Link>
    </section>
    <div className="tour-status">
      {phase === "fallback" ? <button onClick={() => { track("retry", { stage: "tour" }); setPhase("loading"); }}>Retry 3D tour</button>
        : phase === "live" && !intro && <span className="tour-hint"><Icon name="mouse" />Drag to look around</span>}
    </div>
    {panel && <HomePanel title={panel} close={() => setPanel(undefined)} />}
  </main>;
}
