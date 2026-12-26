"use client";

import { track } from "@/lib/analytics";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import halls from "@/data/hall-index.json";
import { createPortal } from "react-dom";

const endpoint = "https://formspree.io/f/mjyrjobk";
type Status = "idle" | "sending" | "success" | "error";

function Feedback({ context, editor, status, submit }: {
  context?: string;
  editor: boolean;
  status: Status;
  submit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (status === "success") return <p role="status">Thank you! Your feedback was sent.</p>;
  const sending = status === "sending";
  return <form action={endpoint} method="post" onSubmit={submit}>
    <input type="hidden" name="subject" value="TerpSpace feedback" />
    {context && <label>About<input name="context" value={context} readOnly /></label>}
    <label>Topic
      <select name="topic" defaultValue={editor ? "Bug" : "General feedback"}>
        <option>Bug</option>
        <option>Inaccurate room layout</option>
        <option>Furniture issue</option>
        <option>Feature suggestion</option>
        <option>General feedback</option>
      </select>
    </label>
    <label>Message
      <textarea name="message" rows={5} required maxLength={3000} placeholder="What happened, or what would you change?" />
    </label>
    <label>Reply email (optional)<input name="email" type="email" autoComplete="email" /></label>
    <small>Please leave room numbers and personal details out of your message.</small>
    {status === "error" && <p role="alert">Couldn’t send your feedback. Check your connection and try again.</p>}
    <button className="site-send" type="submit" disabled={sending}>
      {sending ? "Sending…" : "Send feedback"}
    </button>
  </form>;
}

export function SiteFooter() {
  const pathname = usePathname();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const style = document.documentElement.style;
    const resize = () => {
      style.setProperty("--visible-height", `${viewport.height}px`);
      style.setProperty("--keyboard-offset", `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, []);
  const [feedback, setFeedback] = useState<{ context?: string }>();
  const [status, setStatus] = useState<Status>("idle");
  const sending = useRef(false);
  const editor = pathname === "/rooms";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || status === "success") return;
    sending.current = true;
    setStatus("sending");
    track("feedback", { action: "submit" });
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(event.currentTarget),
        redirect: "error",
      });
      if (!response.ok) throw new Error("Feedback rejected");
      setStatus("success");
      track("feedback", { action: "success" });
    } catch {
      setStatus("error");
      track("feedback", { action: "failure" });
    } finally {
      sending.current = false;
    }
  }

  function openFeedback() {
    if (sending.current) return;
    setStatus("idle");
    track("feedback", { action: "open" });
    const example = new URLSearchParams(window.location.search).get("example");
    const hall = halls.find(item => pathname === `/halls/${item.id}` ||
      editor && (example === `${item.id}-single` || example === `${item.id}-double`));
    setFeedback({ context: hall?.name });
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (feedback) dialog.current?.showModal(); }, [feedback]);
  return <footer className="site-footer">
    <nav aria-label="Site information" className="site-links">
      <Link href="/about" onClick={() => track("navigation", { target: "about" })}>About</Link>
      <Link href="/policy" onClick={() => track("navigation", { target: "privacy" })}>Privacy</Link>
      <button type="button" onClick={openFeedback} disabled={status === "sending"}>Feedback</button>
      <Link href="/contact" onClick={() => track("navigation", { target: "contact" })}>Contact</Link>
      <a href="/THIRD-PARTY-NOTICES.txt" onClick={() => track("navigation", { target: "credits" })} target="_blank" rel="noopener" aria-label="Asset credits and licenses">Credits</a>
    </nav>
    {feedback && createPortal(
      <dialog ref={dialog}
        className="site-dialog" aria-labelledby="site-title" onClose={() => setFeedback(undefined)}>
        <button className="site-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
        <h2 id="site-title">Feedback</h2>
        <Feedback context={feedback.context} editor={editor} status={status} submit={submit} />
      </dialog>, document.body)}
  </footer>;
}
