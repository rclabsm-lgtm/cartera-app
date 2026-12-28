"use client";

import type { Company } from "@/lib/value/types";
import type { Evaluation } from "@/lib/value/engine";
import { VerdictTag, day, pct, usd } from "./bits";

export interface Row {
  c: Company;
  e: Evaluation;
}

const MAX = 2.1; // el eje va de 0 a 2,1 veces el precio de hoy
const at = (x: number) => `${(Math.min(MAX, Math.max(0, x)) / MAX) * 100}%`;

export function headline(rows: Row[]): string {
  const pass = rows.filter((r) => r.e.verdict === "pasa");
  const old = rows.filter((r) => r.e.verdict === "datos").length;
  if (old === rows.length) return "Actualiza los precios antes de decidir nada";
  if (!pass.length) return `Hoy, no hacer nada: ninguna de las ${rows.length} pasa el filtro`;
  if (pass.length === 1) return `Una empresa pasa el filtro: ${pass[0].c.name}`;
  return `${pass.length} empresas pasan el filtro: ${pass.map((p) => p.c.name).join(", ")}`;
}

export function Radar({ rows, open }: { rows: Row[]; open: (t: string) => void }) {
  const best = rows[0];
  return (
    <div className="space-y-6">
      <section>
        <h1 className="max-w-[20ch] text-[34px] font-semibold leading-[1.05] tracking-tight sm:text-[48px]">{headline(rows)}</h1>
        <p className="mt-3 max-w-[62ch] text-[16px] leading-relaxed text-muted">
          La más cercana es {best.c.name}: {best.e.discount >= 0 ? `cotiza un ${pct(best.e.discount)} por debajo` : `cotiza un ${pct(-best.e.discount)} por encima`} de lo que vale
          según sus escenarios. Las reglas la dejarían pasar por debajo de {usd(best.e.entry)}{best.e.toEntry > 0 ? `, un ${pct(best.e.toEntry)} menos que hoy` : ""}.
        </p>
      </section>

      <section className="card !px-0 !pb-2">
        <div className="px-5 sm:px-6">
          <h2 className="text-[19px] font-semibold tracking-tight">Lo que vale cada una frente a lo que cuesta</h2>
          <p className="mt-1 max-w-[65ch] text-[14px] leading-relaxed text-muted">
            La línea vertical es el precio de hoy. La barra va del escenario pesimista al optimista y el punto es el valor razonable. Pasa el filtro cuando el punto llega a la marca ▾.
          </p>
        </div>
        <ul className="mt-4">
          {rows.map(({ c, e }) => {
            const r = (v: number) => v / e.price;
            const need = e.value / e.entry;
            return (
              <li key={c.ticker} className="border-t border-line">
                <button type="button" onClick={() => open(c.ticker)} className="block w-full px-5 py-3.5 text-left transition hover:bg-bg/60 sm:px-6"
                  aria-label={`${c.name}: valor ${usd(e.value)}, precio ${usd(e.price)}. Abrir ficha`}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate">
                      <span className="font-semibold">{c.name}</span> <span className="text-[13px] text-muted">{c.ticker}</span>
                    </span>
                    <VerdictTag v={e.verdict} />
                  </span>
                  <span className="relative mt-2 block h-6" aria-hidden>
                    <span className="absolute inset-x-0 top-3 h-px bg-line" />
                    <span className="absolute top-[9px] h-1.5 rounded-full bg-muted/45" style={{ left: at(r(e.values.pess)), width: `calc(${at(r(e.values.opt))} - ${at(r(e.values.pess))})` }} />
                    <span className="absolute inset-y-0 w-0.5 bg-fg" style={{ left: `calc(${at(1)} - 1px)` }} />
                    <span className="absolute -top-0.5 text-[11px] leading-none text-muted" style={{ left: `calc(${at(need)} - 5px)` }}>▾</span>
                    <span className={`absolute top-[5px] h-3.5 w-3.5 rounded-full border-2 border-surface ${e.discount > 0 ? "bg-up" : "bg-down"}`} style={{ left: `calc(${at(r(e.value))} - 7px)` }} />
                  </span>
                  <span className="mt-1 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted">
                    <span>Cuesta {usd(e.price)}, vale {usd(e.value)}</span>
                    <span>Pasaría por debajo de {usd(e.entry)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <Calendar rows={rows} open={open} />
    </div>
  );
}

function Calendar({ rows, open }: { rows: Row[]; open: (t: string) => void }) {
  const next = [...rows].sort((a, b) => a.c.nextEvent.date.localeCompare(b.c.nextEvent.date)).slice(0, 6);
  return (
    <section className="card">
      <h2 className="text-[19px] font-semibold tracking-tight">Cuándo toca volver a mirar</h2>
      <p className="mt-1 max-w-[65ch] text-[14px] text-muted">El sistema se revisa con resultados o noticias graves, no cada día.</p>
      <ol className="mt-4 divide-y divide-line">
        {next.map(({ c }) => (
          <li key={c.ticker}>
            <button type="button" onClick={() => open(c.ticker)} className="flex min-h-11 w-full items-baseline gap-4 py-2.5 text-left text-[15px]">
              <span className="w-16 shrink-0 font-semibold">{day(c.nextEvent.date)}</span>
              <span className="min-w-0">{c.name}<span className="text-muted">: {c.nextEvent.label.toLowerCase()}{c.nextEvent.estimated ? " (fecha estimada)" : ""}</span></span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
