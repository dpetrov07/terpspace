import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string) {
  const local = phase === PHASE_DEVELOPMENT_SERVER && process.env.PRIVATE_ROOMS === "1";
  const production = process.env.VERCEL_ENV === "production" && process.env.PRIVATE_ROOMS !== "1";
  if (production && !process.env.NEXT_PUBLIC_POSTHOG_KEY) {
    console.warn("PostHog is disabled. Set NEXT_PUBLIC_POSTHOG_KEY before deploying the beta.");
  }
  return {
    env: { NEXT_PUBLIC_MONITORING: String(production) },
    distDir: local ? ".next-private" : ".next",
    async headers() {
      return [{ source: "/:folder(product-models|product-thumbnails|textures|university-models)/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }];
    },
    turbopack: {
      resolveAlias: { "@catalog": local ? "./private/catalog.ts" : "./src/data/examples.ts" },
    },
  };
}
