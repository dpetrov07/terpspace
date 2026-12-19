import type { Metadata } from "next";
import { brandLogo } from "@/components/Brand";
import { Monitoring } from "@/components/Monitoring";
import "./globals.css";

const title = "DormPlanner · Plan your dorm room in 3D";
const description = "Try sample UMD dorm rooms, arrange furniture and save a layout in your browser. An independent student project.";
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;

export const metadata: Metadata = {
  icons: { icon: brandLogo },
  metadataBase: new URL(domain ? `https://${domain}` : "http://localhost:3000"),
  title: { default: title, template: "%s · DormPlanner" },
  description,
  openGraph: { title, description, siteName: "DormPlanner", type: "website", images: [{ url: "/dormplanner-share.png", width: 1200, height: 630, alt: title }] },
  twitter: { card: "summary_large_image", title, description, images: ["/dormplanner-share.png"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    {children}
    {process.env.VERCEL_ENV === "production" && <Monitoring />}
  </body></html>;
}
