import { InfoPage } from "@/components/InfoPage";

export const metadata = { title: "Privacy Policy" };

export default function Policy() {
  return <InfoPage title="Privacy Policy" showBack>
    <section>
      <h2>Room and furniture estimates</h2>
      <p>TerpSpace is an independent student project with no official affiliation with the University of Maryland. Room dimensions, fixtures, furniture models, layouts, and product prices are approximate. Confirm measurements and furnishings for your assigned room before buying or moving furniture.</p>
    </section>
    <section>
      <h2>Saved layouts</h2>
      <p>Save Layout stores your furniture choices and positions in this browser’s localStorage. Anyone using this browser profile can reopen them. Reset Layout removes the current save. Clearing site data removes all saves. Shopping list ownership and graphics settings also stay in this browser. The tutorial uses localStorage to remember that it appeared. The intro uses sessionStorage to remember that you’ve seen it in this tab.</p>
    </section>
    <section>
      <h2>Feedback and email</h2>
      <p>When you submit feedback, <a href="https://formspree.io/legal/privacy-policy/">Formspree</a> processes your topic, message, any hall shown and optional reply email for delivery to the developer. PostHog records when you open the form, try to send it and whether the request succeeds or fails.</p>
      <p>The developer uses messages to improve TerpSpace and reply to questions. To request deletion, email <a href="mailto:danielpetrovmd@gmail.com">danielpetrovmd@gmail.com</a>.</p>
    </section>
    <section>
      <h2>Usage and performance</h2>
      <p>On the production site, Vercel Web Analytics measures visits, page views and referral sources. Vercel Speed Insights measures loading speed and responsiveness using browser performance metrics. Vercel may receive page paths, browser and device details, and approximate location.</p>
      <p>PostHog measures how people use the planner. It stores a random browser identifier in localStorage to connect visits and measure return usage. Clearing site data resets that identifier. People sharing a browser profile may appear as one visitor.</p>
      <p>We send interaction types, page categories, hall and room type, product details, search result counts, device category, graphics settings and success or error indicators. We exclude search text, room numbers, furniture positions, saved layouts, feedback contents and email addresses. Session recording and automatic interaction capture are disabled. PostHog receives network requests from your browser. See <a href="https://posthog.com/privacy">PostHog’s privacy policy</a>.</p>
      <p>Both Vercel tools collect measurements without tracking cookies. TerpSpace strips query parameters and fragments from the page URLs it reports to either service. Saved layouts stay in your browser, and feedback is handled separately through the form.</p>
      <p>See Vercel’s privacy information for <a href="https://vercel.com/docs/analytics/privacy-policy">Web Analytics</a> and <a href="https://vercel.com/docs/speed-insights/privacy-policy">Speed Insights</a>. The web host may log requests, including IP addresses. Product links open retailer sites with their own privacy policies.</p>
    </section>
  </InfoPage>;
}
