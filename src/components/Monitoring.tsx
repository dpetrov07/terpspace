"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/analytics";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

function omitUrlParameters<T extends { url: string }>(event: T): T {
  return { ...event, url: event.url.split(/[?#]/, 1)[0] };
}

export function Monitoring() {
  const path = usePathname();
  useEffect(() => {
    const page = path === "/" ? "home" : path.startsWith("/halls/") ? "hall" :
      ["/halls", "/rooms", "/about", "/policy", "/contact"].includes(path) ? path.slice(1) : "other";
    track("page_view", { page });
  }, [path]);
  return <>
    <Analytics beforeSend={omitUrlParameters} />
    <SpeedInsights beforeSend={omitUrlParameters} />
  </>;
}
