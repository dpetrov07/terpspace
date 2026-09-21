import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UMD Dorm Room Planner",
  description: "A scaled 3D prototype of a Pyon-Chen double room.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
