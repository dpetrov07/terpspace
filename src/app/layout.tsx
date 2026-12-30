import type { Metadata } from "next";
import { brandLogo } from "@/components/Brand";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

const title = "TerpSpace · Plan your dorm room in 3D";
const description = "Plan your University of Maryland dorm room in 3D. Arrange furniture and save your layout in your browser.";

export const viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" } as const;

export const metadata: Metadata = {
  icons: { icon: brandLogo },
  title: { default: title, template: "%s · TerpSpace" },
  applicationName: "TerpSpace",
  description,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    {children}
    <SiteFooter />
  </body></html>;
}
