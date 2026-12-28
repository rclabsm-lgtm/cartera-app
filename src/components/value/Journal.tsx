"use client";

import { useState } from "react";
import type { DecisionKind, JournalEntry, Market } from "@/lib/value/types";
import { sinceDecision } from "@/lib/value/engine";
import { companyByTicker } from "@/lib/value/companies";
import { day, signed, tone, usd } from "./bits";

const kinds: Record<DecisionKind, string> = { pasar: "Dejada pasar", esperar: "En espera", compra: "Compra ficticia", venta: "Venta ficticia", revision: "Revisión de tesis" };

export function Journal({ entries, market, snapshot, doneToday, open }: {
  entries: JournalEntry[]; market: Market; snapshot: () => Promise<void>; doneToday: boolean; open: (t: string) => void;
}) {
  const [filter, setFilter] = useState<"todas" | "mias" | "motor">("todas");
  const [busy, setBusy] = useState(false);
  const list = entries.filter((e) => filter === "todas" || e.auto === (filter === "motor"));
  const passed = entries.filter((e) => e.kind === "pasar" || e.kind === "esperar").flatMap((e) => {
    const s = sinceDecision(e, market);
    return s ? [s] : [];
  });
  const beat = passed.filter((s) => s.stock > s.vuaa).length;
  const days = [...new Set(list.map((e) => e.date))];
  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-[34px] font-semibold leading-[1.05] tracking-tight sm:text-[44px]">Diario de decisiones</h1>
        <p className="mt-3 max-w-[62ch] text-[16px] leading-relaxed text-muted">
          {passed.length
            ? `De ${passed.length} decisiones de no comprar, en ${passed.length - beat} acertaste: la acción lo ha hecho peor que VUAA desde entonces.`
            : "Las decisiones de no comprar también cuentan. Cuando haya precios posteriores, aquí verás si las reglas te ahorraron pérdidas o te hicieron perder oportunidades."}
        </p>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        {([["todas", "Todas"], ["mias", "Mías"], ["motor", "De las reglas"]] as const).map(([k, t]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`min-h-11 rounded-full border px-4 text-[14px] ${filter === k ? "border-fg bg-fg text-bg" : "border-line"}`}>{t}</button>
        ))}
        <button type="button" className="min-h-11 px-2 text-[14px] underline underline-offset-4 disabled:no-underline disabled:opacity-60 sm:ml-auto" disabled={busy || doneToday}
          onClick={async () => { setBusy(true); try { await snapshot(); } finally { setBusy(false); } }}>
          {doneToday ? "Foto de hoy guardada" : "Guardar la foto de hoy"}
        </button>
      </div>
      {!list.length && <p className="card text-[15px] text-muted">No hay nada aquí todavía. «Guardar la foto de hoy» anota el veredicto de las reglas para todas las empresas.</p>}
      {days.map((d) => (
        <section key={d} className="card !px-0 !pb-0">
          <h2 className="px-5 text-[17px] font-semibold sm:px-6">{day(d, true)}</h2>
          <ul className="mt-3">
            {list.filter((e) => e.date === d).map((e) => {
              const s = sinceDecision(e, market);
              return (
                <li key={e.id} className="border-t border-line px-5 py-3.5 sm:px-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <button type="button" onClick={() => open(e.ticker)} className="py-1 font-semibold hover:underline">{companyByTicker(e.ticker)?.name ?? e.ticker}</button>
                    <span className="text-[14px] text-muted">{kinds[e.kind]} a {usd(e.priceUsd)}</span>
                  </div>
                  <p className="mt-0.5 text-[15px] leading-relaxed">{e.reason}</p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {e.auto ? "La escribieron las reglas" : "Tuya"}
                    {s && <>. Desde entonces <span className={tone(s.stock)}>{signed(s.stock)}</span>, VUAA {signed(s.vuaa)}</>}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
