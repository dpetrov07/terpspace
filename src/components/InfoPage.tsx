import type { ReactNode } from "react";
import { BackButton } from "@/components/BackButton";
import { Brand } from "@/components/Brand";

export function InfoPage({ title, children, showBack }: { title: string; children: ReactNode; showBack?: boolean }) {
  return <main className="home-shell">
    <header className="info-header">
      <Brand className="home-brand" />
      {showBack && <BackButton />}
    </header>
    <article className="info-page">
      <h1>{title}</h1>
      {children}
    </article>
  </main>;
}
