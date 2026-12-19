"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

function omitUrlParameters<T extends { url: string }>(event: T): T {
  return { ...event, url: event.url.split(/[?#]/, 1)[0] };
}

export function Monitoring() {
  return <>
    <Analytics beforeSend={omitUrlParameters} />
    <SpeedInsights beforeSend={omitUrlParameters} />
  </>;
}
