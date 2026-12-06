import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maryland Room Planner",
  description: "Explore plan-based Pyon-Chen rooms and save furniture layouts.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
