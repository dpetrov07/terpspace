import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string) {
  const local = phase === PHASE_DEVELOPMENT_SERVER && process.env.PRIVATE_ROOMS === "1";
  return {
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
