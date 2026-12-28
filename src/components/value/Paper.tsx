"use client";

import { useState } from "react";
import type { Market, PaperTrade } from "@/lib/value/types";
import { PAPER_START_EUR, type PaperSummary } from "@/lib/value/engine";
import { companyByTicker } from "@/lib/value/companies";
import { day, eur, pct, signed, tone } from "./bits";

export function Paper({ paper, trades, market, sell, open }: {
  paper: PaperSummary; trades: PaperTrade[]; market: Market; sell: (t: string, reason: string) => Promise<void>; open: (t: string) => void;
}) {
  const diff = paper.totalEur - paper.shadowEur;
  const max = Math.max(paper.totalEur, paper.shadowEur);
  const started = trades.length > 0;
  return (
    <div className="space-y-6">
      <section>
        <p className="text-[15px] text-muted">Cartera ficticia</p>
        <h1 className="mt-1 text-[44px] font-semibold leading-none tracking-tight sm:text-[60px]">{eur(paper.totalEur)}</h1>
        <p className={`mt-3 text-[16px] ${tone(paper.totalEur / PAPER_START_EUR - 1)}`}>{signed(paper.totalEur / PAPER_START_EUR - 1)} <span className="text-muted">desde {eur(PAPER_START_EUR)}</span></p>
      </section>

      {started ? (
        <section className="card">
          <h2 className="text-[19px] font-semibold tracking-tight">{Math.abs(diff) < 1 ? "Vas igual que con VUAA" : diff > 0 ? `Le sacas ${eur(diff)} a VUAA` : `VUAA te saca ${eur(-diff)}`}</h2>
          <p className="mt-1 max-w-[65ch] text-[14px] text-muted">Cada compra tiene una sombra: el mismo dinero, el mismo día, en VUAA. Con precios del {day(market.date, true)}.</p>
          {([["Tus decisiones", paper.totalEur, "bg-fg"], ["Lo mismo en VUAA", paper.shadowEur, "bg-muted/60"]] as const).map(([k, v, cls]) => (
            <div key={k} className="mt-4">
              <div className="flex justify-between text-[15px]"><span>{k}</span><span className="font-semibold">{eur(v)}</span></div>
              <div className="mt-1.5 h-3 rounded-r bg-line/60"><div className={`h-full rounded-r ${cls}`} style={{ width: `${(v / max) * 100}%` }} /></div>
            </div>
          ))}
          <p className="mt-4 text-[14px] text-muted">Hacen falta años y muchas decisiones para saber si es acierto o suerte. No incluye dividendos, comisiones ni impuestos.</p>
        </section>
      ) : (
        <section className="card">
          <h2 className="text-[19px] font-semibold tracking-tight">Todo en efectivo, y está bien así</h2>
          <p className="mt-1 max-w-[65ch] text-[15px] leading-relaxed text-muted">
            Ninguna compra todavía. Abre la ficha de una empresa y decide abajo del todo. Cada compra se comparará con haber puesto ese dinero en VUAA el mismo día.
          </p>
        </section>
      )}

      {paper.positions.length > 0 && (
        <section className="card !px-0 !pb-0">
          <h2 className="px-5 text-[19px] font-semibold tracking-tight sm:px-6">Posiciones</h2>
          <ul className="mt-3">
            {paper.positions.map((p) => <Position key={p.ticker} p={p} sell={sell} open={open} />)}
            <li className="flex justify-between border-t border-line px-5 py-4 text-[15px] sm:px-6"><span>Efectivo</span><span>{eur(paper.cashEur)}</span></li>
          </ul>
        </section>
      )}
      {trades.some((t) => t.exception) && <Exceptions trades={trades} market={market} />}
    </div>
  );
}

function Position({ p, sell, open }: { p: PaperSummary["positions"][number]; sell: (t: string, r: string) => Promise<void>; open: (t: string) => void }) {
  const [selling, setSelling] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const r = p.valueEur / p.costEur - 1;
  const v = p.shadowEur / p.costEur - 1;
  return (
    <li className="border-t border-line px-5 py-4 sm:px-6">
      <div className="flex items-baseline justify-between gap-4">
        <button type="button" onClick={() => open(p.ticker)} className="min-h-11 font-semibold hover:underline">{companyByTicker(p.ticker)?.name ?? p.ticker}</button>
        <span className="font-semibold">{eur(p.valueEur)}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-[14px] text-muted">
        <span><span className={tone(r)}>{signed(r)}</span>, VUAA {signed(v)}, pesa {pct(p.weight, 1)}</span>
        {!selling && <button type="button" onClick={() => setSelling(true)} className="min-h-11 underline underline-offset-4">Vender en ficticio</button>}
      </div>
      {selling && (
        <div className="mt-3">
          <label htmlFor={`sell-${p.ticker}`} className="label">Por qué vendes. Que haya caído no basta: ¿qué ha cambiado en la tesis?</label>
          <textarea id={`sell-${p.ticker}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="field !text-[16px]" />
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn min-h-11" onClick={async () => {
              if (reason.trim().length < 10) return setError("Escribe el motivo en una frase.");
              try { await sell(p.ticker, reason.trim()); } catch { setError("No se ha podido guardar."); }
            }}>Vender todo</button>
            <button type="button" className="btn-ghost min-h-11" onClick={() => setSelling(false)}>Cancelar</button>
          </div>
          {error && <p role="alert" className="mt-2 text-[14px] text-down">{error}</p>}
        </div>
      )}
    </li>
  );
}

function Exceptions({ trades, market }: { trades: PaperTrade[]; market: Market }) {
  const avg = (list: PaperTrade[]) => {
    const rs = list.filter((t) => t.side === "buy" && market.prices[t.ticker]).map((t) => market.prices[t.ticker].value / market.eurusd / (t.priceUsd / t.eurusd) - market.vuaa / t.vuaa);
    return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null;
  };
  const yes = avg(trades.filter((t) => t.exception));
  const no = avg(trades.filter((t) => !t.exception));
  return (
    <section className="card">
      <h2 className="text-[19px] font-semibold tracking-tight">Tu instinto contra las reglas</h2>
      <p className="mt-1 text-[14px] text-muted">Media de lo que cada compra le saca a VUAA, en puntos.</p>
      <div className="mt-4 grid grid-cols-2 gap-4">
        {([["Excepciones tuyas", yes], ["Compras que pasaron el filtro", no]] as const).map(([k, v]) => (
          <div key={k}><p className="text-[13px] text-muted">{k}</p><p className="text-[28px] font-semibold tracking-tight">{v == null ? "Ninguna" : signed(v)}</p></div>
        ))}
      </div>
    </section>
  );
}
