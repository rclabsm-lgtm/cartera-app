const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", useGrouping: "always" });
const eur0 = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: "always" });
const num = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 6 });
const pct = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const fmtEur = (v: number | null | undefined) => (v == null ? "—" : eur.format(v));
export const fmtEur0 = (v: number | null | undefined) => (v == null ? "—" : eur0.format(v));
export const fmtNum = (v: number | null | undefined) => (v == null ? "—" : num.format(v));
export const fmtPct = (v: number | null | undefined) => (v == null ? "—" : `${pct.format(v)} %`);
export const fmtSignedPct = (v: number | null | undefined) =>
  v == null ? "—" : `${v > 0 ? "+" : ""}${pct.format(v)} %`;
export const fmtSignedEur = (v: number | null | undefined) =>
  v == null ? "—" : `${v > 0 ? "+" : ""}${eur.format(v)}`;
export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso + (iso.length === 10 ? "T00:00:00" : "")).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const toneClass = (v: number | null | undefined) =>
  v == null || Math.abs(v) < 1e-9 ? "text-muted" : v > 0 ? "text-up" : "text-down";

/** Fecha ISO (AAAA-MM-DD) dentro de `days` días. */
export function isoInDays(days: number): string {
  return new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
}
