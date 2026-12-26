"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import halls from "@/data/public-halls.json";
import { createPortal } from "react-dom";

const email = "danielpetrovmd@gmail.com";

function Feedback({ context, editor }: { context?: string; editor: boolean }) {
  return <form action={`https://formsubmit.co/${email}`} method="post" target="_blank" rel="noopener">
    <input type="hidden" name="_subject" value="TerpSpace feedback" />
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
    <label>Reply email (optional)<input name="contact" type="email" autoComplete="email" /></label>
    <small>Please leave room numbers and personal details out of your message.</small>
    <button className="site-send" type="submit">Send feedback</button>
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
  const editor = pathname === "/rooms";
  function openFeedback() {
    const example = new URLSearchParams(window.location.search).get("example");
    const hall = halls.find(item => pathname === `/halls/${item.id}` ||
      editor && (example === `${item.id}-single` || example === `${item.id}-double`));
    setFeedback({ context: hall?.name });
  }
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (feedback) dialog.current?.showModal(); }, [feedback]);
  return <footer className="site-footer">
    <nav aria-label="Site information" className="site-links">
      <Link href="/about">About</Link>
      <Link href="/policy">Privacy</Link>
      <button type="button" onClick={openFeedback}>Feedback</button>
      <Link href="/contact">Contact</Link>
      <a href="/THIRD-PARTY-NOTICES.txt" target="_blank" rel="noopener" aria-label="Asset credits and licenses">Credits</a>
    </nav>
    {feedback && createPortal(
      <dialog ref={dialog}
        className="site-dialog" aria-labelledby="site-title" onClose={() => setFeedback(undefined)}>
        <button className="site-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
        <h2 id="site-title">Feedback</h2>
        <Feedback context={feedback.context} editor={editor} />
      </dialog>, document.body)}
  </footer>;
}
