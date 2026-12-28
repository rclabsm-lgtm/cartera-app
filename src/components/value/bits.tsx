"use client";

import type { ReactNode } from "react";
import type { Verdict } from "@/lib/value/engine";
import { verdictText } from "@/lib/value/journal";

const nf = (d: number) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const fmts = [nf(0), nf(1), nf(2)];
export const num = (x: number, d: 0 | 1 | 2 = 0) => fmts[d].format(x);
export const usd = (x: number) => `${num(x, x < 100 ? 2 : 0)} $`;
export const usd2 = (x: number) => `${num(x, 2)} $`;
export const eur = (x: number, d: 0 | 1 | 2 = 0) => `${num(x, d)} €`;
export const pct = (x: number, d: 0 | 1 = 0) => `${num(x * 100, d)} %`;
export const signed = (x: number, d: 0 | 1 = 1) => `${x > 0 ? "+" : ""}${num(x * 100, d)} %`;
export const day = (iso: string, year = false) =>
  new Date(iso.slice(0, 10) + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
export const tone = (x: number) => (Math.abs(x) < 0.0005 ? "text-muted" : x > 0 ? "text-up" : "text-down");
/** Acepta «1.234,56» y «1234.56». */
export const parseNum = (s: string) => Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);

const icons: Record<Verdict, string> = { pasa: "M5 12.5l4.5 4.5L19 7.5", esperar: "M12 7v5l3 2", cerca: "M12 7v5l3 2", nada: "M7 12h10", revisar: "M12 7v6M12 16.5v.5", datos: "M12 7v6M12 16.5v.5" };
const tones: Record<Verdict, string> = { pasa: "text-up", esperar: "text-fg", cerca: "text-fg", nada: "text-muted", revisar: "text-warn", datos: "text-warn" };

export function VerdictTag({ v }: { v: Verdict }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-medium ${tones[v]}`}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={icons[v]} />
      </svg>
      {verdictText[v].label}
    </span>
  );
}

export function Section({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="card">
      <h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>
      {note && <p className="mt-1 max-w-[65ch] text-[14px] leading-relaxed text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Slider({ id, label, value, min, max, step, show, onChange }: {
  id: string; label: string; value: number; min: number; max: number; step: number; show: string; onChange: (v: number) => void;
}) {
  return (
    <label htmlFor={id} className="block">
      <span className="flex items-baseline justify-between text-[14px]">
        <span className="text-muted">{label}</span>
        <span className="font-semibold">{show}</span>
      </span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full accent-[var(--fg)]" />
    </label>
  );
}

/** Columnas pequeñas de un dato por ejercicio, con negativos bajo la línea de cero. */
export function YearBars({ title, rows, unit }: { title: string; rows: { label: string; v: number }[]; unit: string }) {
  const max = Math.max(0, ...rows.map((r) => r.v));
  const min = Math.min(0, ...rows.map((r) => r.v));
  const span = max - min || 1;
  const zero = (max / span) * 100;
  const d = Math.max(Math.abs(max), Math.abs(min)) < 100 ? 1 : 0;
  return (
    <figure className="min-w-0">
      <figcaption className="text-[14px] font-medium">{title} <span className="font-normal text-muted">({unit})</span></figcaption>
      <div className="mt-3 flex gap-1.5">
        {rows.map((r, i) => (
          <div key={r.label} className="min-w-0 flex-1 text-center" title={`${r.label}: ${num(r.v, 2)}`}>
            <div className="text-[12px] text-muted">{num(r.v, d)}</div>
            <div className="relative mt-1 h-20">
              <div className="absolute inset-x-0 border-t border-line" style={{ top: `${zero}%` }} />
              <div
                className={`absolute inset-x-0 mx-auto max-w-6 ${r.v < 0 ? "rounded-b bg-down" : `rounded-t ${i === rows.length - 1 ? "bg-fg" : "bg-muted/50"}`}`}
                style={{ top: `${r.v >= 0 ? zero - (r.v / span) * 100 : zero}%`, height: `${Math.max(1, (Math.abs(r.v) / span) * 100)}%` }}
              />
            </div>
            <div className="mt-1 text-[11px] leading-tight text-muted">{r.label}</div>
          </div>
        ))}
      </div>
    </figure>
  );
}
