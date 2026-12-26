"use client";

import { track } from "@/lib/analytics";
import { useRouter } from "next/navigation";

export function BackButton() {
  const router = useRouter();

  return <button type="button" className="page-back" onClick={() => {
    track("navigation", { target: "back" });
    if (window.history.length > 1) router.back();
    else router.replace("/");
  }}><span aria-hidden="true">←</span> Back</button>;
}
