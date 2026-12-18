import type { Metadata } from "next";
import { brandLogo } from "@/components/Brand";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: brandLogo },
  title: "DormPlanner · University of Maryland",
  description: "Explore modeled UMD residence hall rooms and save furniture layouts.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
