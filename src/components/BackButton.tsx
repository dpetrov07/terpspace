"use client";

import { useRouter } from "next/navigation";

export function BackButton() {
  const router = useRouter();

  return <button type="button" className="page-back" onClick={() => {
    if (window.history.length > 1) router.back();
    else router.replace("/");
  }}><span aria-hidden="true">←</span> Back</button>;
}
