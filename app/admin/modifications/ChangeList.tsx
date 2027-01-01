"use client";

import type { JournalDetail } from "@/lib/admin/journal-kinds";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export type Change = {
  id: string;
  par: string;
  action: string;
  label: string;
  href: string | null;
  details: JournalDetail[];
  at: string;
};

const COLORS = ["#F5B83D", "#A996FF", "#4FB0DC", "#5CC08B", "#F2704F", "#E884C4"];
/** Toujours la même couleur pour la même personne. */
const colorOf = (name: string) => COLORS[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % COLORS.length];

const TZ = "Europe/Paris";
const dayKey = (d: Date) => d.toLocaleDateString("fr-CA", { timeZone: TZ });
const hour = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
function dayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (dayKey(d) === dayKey(now)) return "Aujourd'hui";
  if (dayKey(d) === dayKey(new Date(now.getTime() - 86_400_000))) return "Hier";
  return d.toLocaleDateString("fr-FR", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

/** Modifications rangées par jour ; chaque ligne s'ouvre sur ce qui a changé, avant et après. */
export default function ChangeList({ changes }: { changes: Change[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const days = new Map<string, Change[]>();
  for (const c of changes) {
    const k = dayKey(new Date(c.at));
    days.set(k, [...(days.get(k) ?? []), c]);
  }
  return (
    <div className="flex flex-col gap-7">
      {[...days.entries()].map(([k, list]) => (
        <section key={k} className="flex flex-col gap-2.5">
          <h2 className="display m-0 text-[28px]" suppressHydrationWarning>
            {dayLabel(list[0].at)}
          </h2>
          <ul className="m-0 flex list-none flex-col overflow-hidden rounded-md bg-panel p-0">
            {list.map((c) => {
              const on = open === c.id;
              return (
                <li key={c.id} className="border-b border-line last:border-b-0">
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => setOpen(on ? null : c.id)}
                    className={cn(
                      "flex min-h-16 w-full cursor-pointer items-center gap-3.5 px-4 py-3 text-left text-[16px]",
                      on ? "bg-foreground text-ink" : "hover:bg-raise",
                    )}
                  >
                    <span
                      aria-hidden
                      className="flex h-10 w-10 flex-none items-center justify-center rounded-full font-bold text-ink"
                      style={{ background: colorOf(c.par) }}
                    >
                      {c.par.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1 wrap-break-word">
                      <strong>{c.par}</strong> {c.action} <strong>{c.label}</strong>
                    </span>
                    <span className="flex-none text-[15px]">{hour(c.at)}</span>
                    <ChevronDown className={cn("h-5 w-5 flex-none transition-transform", on && "rotate-180")} aria-hidden />
                  </button>
                  {on && (
                    <div className="flex flex-col gap-4 p-4 sm:pl-17">
                      {c.details.length === 0 && <p className="m-0 text-[16px] text-soft">Pas d&apos;autre détail pour cette modification.</p>}
                      {c.details.map((d, i) => (
                        <div key={i} className="flex flex-col gap-1.5">
                          <strong className="text-[16px]">{d.champ}</strong>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {d.avant !== null && <Value tone="avant" value={d.avant} />}
                            {d.apres !== null && <Value tone="apres" value={d.apres} />}
                          </div>
                        </div>
                      ))}
                      {c.href && (
                        <Link href={c.href} className="self-start text-[16px] font-semibold text-lilac underline-offset-4 hover:underline focus-visible:underline">
                          Voir sur le site
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Value({ tone, value }: { tone: "avant" | "apres"; value: string }) {
  const before = tone === "avant";
  return (
    <div className={cn("min-w-0 rounded-md px-4 py-3", before ? "bg-[#3B1A26]" : "bg-[#173528]")}>
      <span className={cn("text-[15px]", before ? "text-[#FFB3B6]" : "text-[#8FE0B3]")}>{before ? "Avant" : "Après"}</span>
      <p className="m-0 max-h-60 overflow-y-auto whitespace-pre-wrap wrap-break-word text-[16px]">{value}</p>
    </div>
  );
}
