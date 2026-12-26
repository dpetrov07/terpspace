import type { MetadataRoute } from "next";
import halls from "@/data/hall-index.json";

export default function sitemap(): MetadataRoute.Sitemap {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL || "terpspace.vercel.app";
  return ["", "/halls", ...halls.map(hall => `/halls/${hall.id}`), "/rooms", "/about", "/contact", "/policy"]
    .map(path => ({ url: `https://${domain}${path}` }));
}
