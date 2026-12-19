import { PlanHeader } from "@/components/PlanHeader";
import { residenceHalls } from "@/data/rooms";

export const metadata = { title: "Privacy and site policy" };

export default function Policy() {
  return <main className="home-shell">
    <PlanHeader planner={`/rooms?example=${residenceHalls[0].featuredRoomId}`} />
    <article className="policy">
      <h1>Privacy and site policy</h1>
      <section>
        <h2>Room and furniture estimates</h2>
        <p>TerpSpace is an independent student project with no official affiliation with the University of Maryland. Room dimensions, fixtures, furniture models, layouts, and product prices are approximate. Confirm measurements and furnishings for your assigned room before buying or moving furniture.</p>
      </section>
      <section>
        <h2>Saved layouts</h2>
        <p>Save Layout stores your furniture choices and positions in this browser’s localStorage. Anyone using this browser profile can reopen them. Reset Layout removes the current save. Clearing site data removes all saves. The intro uses sessionStorage to remember that you’ve seen it in this tab.</p>
      </section>
      <section>
        <h2>Feedback and email</h2>
        <p>When you submit feedback, <a href="https://formsubmit.co/privacy.pdf" target="_blank" rel="noreferrer">FormSubmit</a> processes the fields shown, including any hall or room type and optional email, and forwards them to the developer’s Gmail inbox. FormSubmit may use Google reCAPTCHA to prevent spam. Saved layouts stay on your device.</p>
        <p>The developer uses messages to improve TerpSpace and reply to questions. To request deletion, email <a href="mailto:danielpetrovmd@gmail.com">danielpetrovmd@gmail.com</a>.</p>
      </section>
      <section>
        <h2>Usage and performance</h2>
        <p>On the production site, Vercel Web Analytics measures visits, page views and referral sources. Vercel Speed Insights measures loading speed and responsiveness using browser performance metrics. Vercel may receive page paths, browser and device details, and approximate location.</p>
        <p>Both tools collect measurements without tracking cookies. TerpSpace strips query parameters and fragments from the page URLs it reports to either service. Saved layouts stay in your browser, and feedback is handled separately through the form.</p>
        <p>See Vercel’s privacy information for <a href="https://vercel.com/docs/analytics/privacy-policy">Web Analytics</a> and <a href="https://vercel.com/docs/speed-insights/privacy-policy">Speed Insights</a>. The web host may log requests, including IP addresses. Product links open retailer sites with their own privacy policies.</p>
      </section>
    </article>
  </main>;
}
