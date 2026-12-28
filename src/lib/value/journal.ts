import type { Evaluation, Verdict } from "./engine.ts";
import type { Company, DecisionKind, JournalEntry, Market } from "./types.ts";
import { slug } from "./companies.ts";

export const verdictText: Record<Verdict, { label: string; short: string }> = {
  pasa: { label: "Pasa el filtro", short: "Merece que la estudies a fondo. La decisión es tuya." },
  esperar: { label: "Esperar", short: "Hay descuento, pero falla otra regla." },
  cerca: { label: "Cerca", short: "Le falta poco descuento." },
  nada: { label: "No hacer nada", short: "No hay descuento suficiente." },
  revisar: { label: "Revisar la tesis", short: "Ha ocurrido algo que la invalidaría." },
  datos: { label: "Precio antiguo", short: "Actualiza el precio antes de decidir." },
};

const pct = (x: number) => `${Math.round(Math.abs(x) * 100)} %`;

export function autoReason(e: Evaluation): string {
  if (e.verdict === "pasa") return "Cumple todas las reglas.";
  const bad = (id: string) => e.checks.some((c) => c.id === id && !c.ok);
  const gap = Math.round(e.discount * 100);
  const out = [bad("descuento")
    ? `${gap > 0 ? `Cuesta un ${pct(e.discount)} menos` : gap < 0 ? `Cuesta un ${pct(e.discount)} más` : "Cuesta justo"} ${gap ? "de lo que vale" : "lo que vale"} y las reglas piden un descuento del ${pct(e.margin)}.`
    : `Tiene un descuento del ${pct(e.discount)}, suficiente.`];
  if (bad("suelo")) out.push(`Si sale mal, podría caer un ${pct(1 - e.values.pess / e.price)}.`);
  if (bad("tesis")) out.push("Ha ocurrido algo que invalida la tesis.");
  if (bad("calendario")) out.push("Publica resultados en pocos días.");
  if (bad("datos")) out.push("El precio es antiguo.");
  return out.join(" ");
}

export function makeEntry(
  c: Company, e: Evaluation, market: Market, kind: DecisionKind, reason: string, auto: boolean, now: Date,
): JournalEntry {
  const date = localIso(now);
  return {
    id: `diario_${date}_${slug(c.ticker)}_${auto ? "auto" : now.getTime().toString(36)}`,
    date, ticker: c.ticker, kind, priceUsd: e.price, eurusd: market.eurusd, vuaa: market.vuaa, value: e.value, reason, auto,
  };
}

export const autoKind = (e: Evaluation): DecisionKind => (e.verdict === "pasa" || e.verdict === "cerca" || e.verdict === "esperar" ? "esperar" : "pasar");

export function localIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
