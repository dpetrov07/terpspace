"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const email = "danielpetrovmd@gmail.com";
type Panel = "Feedback" | "Privacy Policy" | "Contact";

export function Disclaimer() {
  return <small className="beta-note">Room dimensions, furniture models, prices and layouts are approximate. DormPlanner is an independent student project with no official affiliation with UMD.</small>;
}

function Feedback({ context, editor }: { context?: string; editor: boolean }) {
  return <form action={`https://formsubmit.co/${email}`} method="post" target="_blank" rel="noopener">
    <input type="hidden" name="_subject" value="DormPlanner beta feedback" />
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
    <small>Please omit room numbers and sensitive details. FormSubmit forwards these fields to the developer and opens a new tab to finish sending.</small>
    <button className="beta-send" type="submit">Send feedback</button>
  </form>;
}

function Privacy() {
  return <>
    <h3>Saved layouts</h3>
    <p>Save Layout stores your furniture choices and positions in this browser’s localStorage. Anyone using this browser profile can reopen them. Reset Layout removes the current save. Clearing site data removes all saves. The intro uses sessionStorage to remember that you’ve seen it in this tab.</p>
    <h3>Feedback and email</h3>
    <p>When you submit feedback, <a href="https://formsubmit.co/privacy.pdf" target="_blank" rel="noreferrer">FormSubmit</a> processes the fields shown, including any hall or sample type and optional email, and forwards them to my Gmail inbox. FormSubmit may use Google reCAPTCHA to prevent spam. Saved layouts stay on your device.</p>
    <p>I use messages to improve DormPlanner and reply to questions. You can request deletion of your message by emailing <a href={`mailto:${email}`}>{email}</a>.</p>
    <h3>Usage and performance</h3>
    <p>On the public site, Vercel Web Analytics measures visits, pages viewed and referral sources. Vercel Speed Insights measures loading speed and responsiveness. These tools use page paths and information such as browser, device and country without setting tracking cookies. DormPlanner removes URL query parameters and fragments from reported page URLs. Saved layouts and feedback fields are separate from monitoring.</p>
    <p>See Vercel’s privacy information for <a href="https://vercel.com/docs/analytics/privacy-policy">Web Analytics</a> and <a href="https://vercel.com/docs/speed-insights/privacy-policy">Speed Insights</a>. The web host may log requests, including IP addresses. Product links open retailer sites with their own privacy policies.</p>
  </>;
}

export function BetaLinks({ context, editor = false }: { context?: string; editor?: boolean }) {
  const [panel, setPanel] = useState<Panel>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (panel) dialog.current?.showModal(); }, [panel]);
  return <div className="beta-links">
    <button onClick={() => setPanel("Privacy Policy")}>Privacy</button>
    <button onClick={() => setPanel("Feedback")}>{editor ? "Report an Issue" : "Feedback"}</button>
    <button onClick={() => setPanel("Contact")}>Contact</button>
    <a href="/THIRD-PARTY-NOTICES.txt" target="_blank" rel="noopener" aria-label="Asset credits and licenses">Credits</a>
    {panel && createPortal(
      <dialog ref={dialog}
        className="beta-dialog" aria-labelledby="beta-title" onClose={() => setPanel(undefined)}>
        <button className="beta-close" aria-label="Close" onClick={() => dialog.current?.close()}>×</button>
        <h2 id="beta-title">{panel}</h2>
        {panel === "Feedback" ? <Feedback context={context} editor={editor} /> : panel === "Privacy Policy" ? <Privacy /> : <>
          <p>I’m Daniel, the student developer behind DormPlanner. For questions or help, email me at <a href={`mailto:${email}`}>{email}</a>.</p>
          <Disclaimer />
        </>}
      </dialog>, document.body)}
  </div>;
}
