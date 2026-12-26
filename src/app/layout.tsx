import type { Metadata } from "next";
import { brandLogo } from "@/components/Brand";
import { SiteFooter } from "@/components/SiteFooter";
import { Monitoring } from "@/components/Monitoring";
import "./globals.css";

const title = "TerpSpace · Plan your dorm room in 3D";
const description = "Plan your University of Maryland dorm room in 3D. Arrange furniture and save your layout in your browser.";
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;

export const viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" } as const;

export const metadata: Metadata = {
  icons: { icon: brandLogo },
  metadataBase: new URL(domain ? `https://${domain}` : "http://localhost:3000"),
  title: { default: title, template: "%s · TerpSpace" },
  applicationName: "TerpSpace",
  description,
  openGraph: { title, description, siteName: "TerpSpace", type: "website", images: [{ url: "/terpspace-share.png", width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: ["/terpspace-share.png"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const monitor = process.env.VERCEL_ENV === "production" && process.env.PRIVATE_ROOMS !== "1";
  return <html lang="en"><body>
    {children}
    <SiteFooter />
    {monitor && <Monitoring />}
  </body></html>;
}
