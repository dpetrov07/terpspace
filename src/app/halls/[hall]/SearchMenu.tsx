import { useState } from "react";

export function SearchMenu({ label, value, options, select }: {
  label: string; value: string; options: string[]; select: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const matches = options.filter(item => item.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="search-menu" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === "Escape") {
      event.currentTarget.querySelector("button")?.focus();
      setOpen(false);
    }
  }}>
    <strong>{label}</strong>
    <button aria-label={`${label} ${value}`} aria-expanded={open} onClick={() => { setQuery(""); setOpen(!open); }}>{value}<span>⌄</span></button>
    {open && <div className="search-options">
      <input autoFocus type="search" aria-label={`Search ${label}`} placeholder={`Search ${label.toLowerCase()}…`} value={query} onChange={event => setQuery(event.target.value)}
        onKeyDown={event => { if (event.key === "Enter" && matches.length) { select(matches[0]); setOpen(false); } }} />
      <div>
        {matches.map(item => <button key={item} aria-pressed={item === value} onClick={() => { select(item); setOpen(false); }}>{item}</button>)}
        {!matches.length && <p>No matches</p>}
      </div>
    </div>}
  </div>;
}
