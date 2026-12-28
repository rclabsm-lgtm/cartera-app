import type {
  Company, JournalEntry, Market, PaperTrade, Rules, Scenario, ScenarioKey, ThesisReview,
} from "./types.ts";

// Motor de reglas: cálculo puro, sin IA. Con los mismos datos da siempre el mismo resultado.

export const YEARS = 5;
export const WEIGHTS: Record<ScenarioKey, number> = { pess: 0.25, base: 0.5, opt: 0.25 };

export const DEFAULT_RULES: Rules = {
  hurdle: 0.1,
  baseMargin: 0.2,
  marginPerFlag: 0.05,
  maxMargin: 0.4,
  maxPessimisticLoss: 0.45,
  quietDays: 7,
  maxPriceAgeDays: 10,
  paperMaxPosition: 0.1,
  paperMaxGroup: 0.25,
};

export const PAPER_START_EUR = 10000;

/** Valor hoy de una acción: dividendos de 5 años más el precio de venta final, traídos al presente. */
export function scenarioValue(c: Company, s: Pick<Scenario, "growth" | "multiple">, hurdle: number): number {
  let v = c.extraPerShare;
  for (let t = 1; t <= YEARS; t++) v += (c.dividend * (1 + s.growth) ** t) / (1 + hurdle) ** t;
  return v + (c.start.value * (1 + s.growth) ** YEARS * s.multiple) / (1 + hurdle) ** YEARS;
}

/** Rentabilidad anual si compras a `price` y se cumple el escenario. */
export function scenarioReturn(c: Company, s: Pick<Scenario, "growth" | "multiple">, price: number): number {
  return bisect((r) => scenarioValue(c, s, r) - price, -0.6, 1.5);
}

/** Crecimiento anual que ya está pagando el precio, con el múltiplo del escenario central. */
export function impliedGrowth(c: Company, price: number, hurdle: number): number {
  return bisect((g) => price - scenarioValue(c, { growth: g, multiple: c.scenarios.base.multiple }, hurdle), -0.6, 1.5);
}

/** Raíz de una función decreciente en [lo, hi]. */
function bisect(f: (x: number) => number, lo: number, hi: number): number {
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export interface Flag {
  id: string;
  title: string;
  detail: string;
}

const pct = (x: number, d = 0) => `${(x * 100).toFixed(d).replace(".", ",")} %`;
const dec = (x: number, d = 1) => x.toFixed(d).replace(".", ",");

/** Señales de trampa de valor que salen de las cuentas, no de la opinión. */
export function flags(c: Company): Flag[] {
  const out: Flag[] = [];
  const last = c.years[c.years.length - 1];
  const prev = c.years.slice(0, -1);
  const avgEps = prev.reduce((s, y) => s + y.eps, 0) / prev.length;
  const m = c.metrics;
  if (last.eps > 2.5 * avgEps)
    out.push({ id: "pico", title: "Beneficio en posible pico", detail: `Gana ${dec(last.eps / avgEps)} veces su media de los 5 años anteriores. Un PER bajo sobre un beneficio récord engaña.` });
  if (last.fcf <= 0) out.push({ id: "caja", title: "Quema caja", detail: "La caja libre de los últimos 12 meses es negativa." });
  else if (last.fcf < 0.5 * prev[prev.length - 1].fcf)
    out.push({ id: "caja", title: "La caja libre se ha hundido", detail: `Genera ${pct(1 - last.fcf / prev[prev.length - 1].fcf)} menos que en el último ejercicio cerrado.` });
  if (m.netDebtToEbitda > 2) out.push({ id: "deuda", title: "Deuda alta", detail: `Deuda neta de ${dec(m.netDebtToEbitda)} veces su EBITDA.` });
  if (m.sharesYoY > 1) out.push({ id: "dilucion", title: "Te diluye", detail: `El número de acciones ha subido un ${dec(m.sharesYoY)} % en un año.` });
  if (m.sbcToFcf != null && m.sbcToFcf > 0.25)
    out.push({ id: "sueldos", title: "Sueldos en acciones", detail: `Equivalen al ${pct(m.sbcToFcf)} de la caja libre: es un coste real que el beneficio «ajustado» esconde.` });
  return out;
}

export type Verdict = "pasa" | "cerca" | "esperar" | "nada" | "revisar" | "datos";

export interface Check {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface Evaluation {
  price: number;
  priceDate: string;
  values: Record<ScenarioKey, number>;
  value: number; // ponderado 25/50/25
  margin: number; // descuento que exigen las reglas
  entry: number; // precio al que cumpliría las dos reglas de precio: descuento y pérdida asumible
  discount: number; // descuento actual (negativo = prima)
  toEntry: number; // cuánto tendría que caer (0.12 = 12 %)
  implied: number;
  returns: Record<ScenarioKey, number>;
  flags: Flag[];
  checks: Check[];
  verdict: Verdict;
}

export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b.slice(0, 10) + "T00:00:00Z") - Date.parse(a.slice(0, 10) + "T00:00:00Z")) / 864e5);

export function evaluate(
  c: Company, rules: Rules, today: string,
  opts: { price?: { value: number; date: string }; review?: ThesisReview | null } = {},
): Evaluation {
  const { value: price, date: priceDate } = opts.price ?? c.price;
  const each = <T,>(f: (s: Scenario) => T) =>
    ({ pess: f(c.scenarios.pess), base: f(c.scenarios.base), opt: f(c.scenarios.opt) }) as Record<ScenarioKey, T>;
  const values = each((s) => scenarioValue(c, s, rules.hurdle));
  const value = values.pess * WEIGHTS.pess + values.base * WEIGHTS.base + values.opt * WEIGHTS.opt;
  const fl = flags(c);
  const margin = Math.min(rules.maxMargin, rules.baseMargin + rules.marginPerFlag * fl.length);
  const withMargin = value * (1 - margin);
  const entry = Math.min(withMargin, values.pess / (1 - rules.maxPessimisticLoss));
  const pessLoss = 1 - values.pess / price;
  const age = daysBetween(priceDate, today);
  const toEvent = daysBetween(today, c.nextEvent.date);
  const states = Object.values(opts.review?.states ?? {});
  const broken = states.filter((s) => s.state === "rota").length;
  const doubt = states.filter((s) => s.state === "duda").length;

  const checks: Check[] = [
    { id: "datos", label: "Precio reciente", ok: age <= rules.maxPriceAgeDays, detail: age <= 0 ? "De hoy" : `De hace ${age} ${age === 1 ? "día" : "días"}; el máximo es ${rules.maxPriceAgeDays}` },
    { id: "tesis", label: "Tesis en pie", ok: broken === 0, detail: broken ? `${broken} condición rota` : doubt ? `${doubt} en duda, ninguna rota` : "Nada de lo que la invalidaría ha ocurrido" },
    { id: "descuento", label: `Descuento del ${pct(margin)} o más`, ok: price <= withMargin, detail: price <= value ? `Hoy el descuento es del ${pct(1 - price / value)}` : `Hoy cotiza un ${pct(price / value - 1)} por encima de su valor` },
    { id: "suelo", label: "Pérdida asumible si sale mal", ok: pessLoss <= rules.maxPessimisticLoss, detail: pessLoss > 0 ? `El escenario pesimista vale un ${pct(pessLoss)} menos; el máximo es ${pct(rules.maxPessimisticLoss)}` : "Incluso el escenario pesimista vale más que el precio" },
    { id: "calendario", label: "Sin resultados inminentes", ok: toEvent < 0 || toEvent > rules.quietDays, detail: toEvent < 0 ? "Fecha pasada: hay que revisar la ficha" : `${c.nextEvent.label} en ${toEvent} ${toEvent === 1 ? "día" : "días"}` },
  ];
  const ok = (id: string) => checks.find((k) => k.id === id)!.ok;
  let verdict: Verdict;
  if (!ok("datos")) verdict = "datos";
  else if (!ok("tesis")) verdict = "revisar";
  else if (ok("descuento")) verdict = checks.every((k) => k.ok) ? "pasa" : "esperar";
  else verdict = price <= entry * 1.15 ? "cerca" : "nada";

  return {
    price, priceDate, values, value, margin, entry,
    discount: 1 - price / value,
    toEntry: Math.max(0, 1 - entry / price),
    implied: impliedGrowth(c, price, rules.hurdle),
    returns: each((s) => scenarioReturn(c, s, price)),
    flags: fl, checks, verdict,
  };
}

// ---------- Cartera ficticia y comparación con VUAA ----------

export interface PaperPosition {
  ticker: string;
  shares: number;
  costEur: number;
  valueEur: number;
  shadowEur: number; // lo que valdría ese dinero en VUAA desde el mismo día
  weight: number;
}

export interface PaperSummary {
  positions: PaperPosition[];
  cashEur: number;
  totalEur: number;
  shadowEur: number; // la misma cartera, con cada compra hecha en VUAA
  realizedEur: number;
}

export function paperSummary(trades: PaperTrade[], market: Market): PaperSummary {
  const pos = new Map<string, { shares: number; cost: number; units: number }>();
  let cash = PAPER_START_EUR;
  let shadowCash = PAPER_START_EUR;
  let realized = 0;
  for (const t of [...trades].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))) {
    const p = pos.get(t.ticker) ?? { shares: 0, cost: 0, units: 0 };
    const eur = (t.shares * t.priceUsd) / t.eurusd;
    if (t.side === "buy") {
      p.shares += t.shares;
      p.cost += eur;
      p.units += eur / t.vuaa;
      cash -= eur;
      shadowCash -= eur;
    } else if (p.shares > 0) {
      const f = Math.min(1, t.shares / p.shares);
      const proceeds = (p.shares * f * t.priceUsd) / t.eurusd;
      realized += proceeds - p.cost * f;
      cash += proceeds;
      shadowCash += p.units * f * t.vuaa;
      p.shares *= 1 - f;
      p.cost *= 1 - f;
      p.units *= 1 - f;
    }
    pos.set(t.ticker, p);
  }
  const list = [...pos.entries()]
    .filter(([, p]) => p.shares > 1e-9)
    .map(([ticker, p]) => ({
      ticker, shares: p.shares, costEur: p.cost,
      valueEur: market.prices[ticker] ? (p.shares * market.prices[ticker].value) / market.eurusd : p.cost,
      shadowEur: p.units * market.vuaa, weight: 0,
    }));
  const totalEur = cash + list.reduce((s, p) => s + p.valueEur, 0);
  for (const p of list) p.weight = totalEur > 0 ? p.valueEur / totalEur : 0;
  return {
    positions: list.sort((a, b) => b.valueEur - a.valueEur),
    cashEur: cash, totalEur, realizedEur: realized,
    shadowEur: shadowCash + list.reduce((s, p) => s + p.shadowEur, 0),
  };
}

/** Máximo que las reglas dejan comprar en la cartera ficticia. */
export function paperLimit(c: Company, companies: Company[], s: PaperSummary, rules: Rules): { eur: number; reason: string } {
  const held = (f: (t: string) => boolean) => s.positions.filter((p) => f(p.ticker)).reduce((a, p) => a + p.valueEur, 0);
  const group = new Set(companies.filter((x) => x.group === c.group).map((x) => x.ticker));
  const options = [
    { eur: rules.paperMaxPosition * s.totalEur - held((t) => t === c.ticker), reason: `tope del ${pct(rules.paperMaxPosition)} por empresa` },
    { eur: rules.paperMaxGroup * s.totalEur - held((t) => group.has(t)), reason: `tope del ${pct(rules.paperMaxGroup)} en ${c.group}` },
    { eur: s.cashEur, reason: "efectivo disponible" },
  ];
  const min = options.reduce((a, b) => (b.eur < a.eur ? b : a));
  return { eur: Math.max(0, min.eur), reason: min.reason };
}

/** Qué habría pasado desde una decisión, en euros, contra VUAA. */
export function sinceDecision(e: JournalEntry, market: Market): { stock: number; vuaa: number } | null {
  const p = market.prices[e.ticker];
  if (!p || p.date <= e.date.slice(0, 10)) return null;
  return {
    stock: p.value / market.eurusd / (e.priceUsd / e.eurusd) - 1,
    vuaa: market.vuaa / e.vuaa - 1,
  };
}

// ---------- Peso en la cartera real ----------

export function realWeight(amount: number, portfolio: { items: { label: string; eur: number; stock: boolean }[]; vuaaEur: number }, c: Company) {
  const total = portfolio.items.reduce((s, i) => s + i.eur, 0) + amount;
  const stocks = portfolio.items.filter((i) => i.stock).reduce((s, i) => s + i.eur, 0);
  const direct = portfolio.items.filter((i) => i.stock && i.label === c.ticker).reduce((s, i) => s + i.eur, 0);
  const viaIndex = (portfolio.vuaaEur * c.indexWeight) / 100;
  return {
    position: (direct + amount) / total,
    stocks: (stocks + amount) / total,
    stocksBefore: stocks / (total - amount),
    viaIndex, held: direct,
    effective: (direct + amount + viaIndex) / total,
  };
}
