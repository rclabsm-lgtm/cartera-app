import type { Asset, Quote, Settings, Transaction } from "./types";

export interface Position {
  asset: Asset;
  shares: number;
  costEur: number; // coste de lo que sigues teniendo, con comisiones
  avgPriceEur: number;
  priceEur: number | null; // último precio convertido a EUR
  valueEur: number | null;
  pnlEur: number | null;
  pnlPct: number | null;
  dayChangePct: number | null;
  weightPct: number | null; // sobre cartera total (invertido + liquidez)
  weightInvestedPct: number | null; // sobre lo invertido
  overThreshold: boolean;
}

export interface Summary {
  positions: Position[];
  investedValueEur: number;
  investedCostEur: number;
  pnlEur: number;
  pnlPct: number | null;
  cashEur: number;
  totalEur: number;
  coreValueEur: number;
  stocksValueEur: number;
  coreWeightPct: number;
  stocksWeightPct: number;
  cashWeightPct: number;
  missingPrices: string[];
}

/**
 * Participaciones y coste por coste medio ponderado.
 * Al vender se reduce el coste en proporción; las comisiones de compra suman al coste.
 */
export function holdings(txs: Transaction[]): { shares: number; costEur: number } {
  let shares = 0;
  let cost = 0;
  const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date));
  for (const t of sorted) {
    const n = Number(t.shares);
    if (t.kind === "buy") {
      shares += n;
      cost += n * Number(t.price_eur) + Number(t.fee_eur || 0);
    } else {
      const avg = shares > 0 ? cost / shares : 0;
      const sold = Math.min(n, shares);
      shares -= sold;
      cost -= sold * avg;
    }
  }
  if (shares < 1e-9) return { shares: 0, costEur: 0 };
  return { shares, costEur: cost };
}

export function toEur(price: number, currency: string, eurPerUnit: Record<string, number>): number | null {
  if (currency === "EUR") return price;
  // GBp (peniques) en algunas cotizaciones de Londres
  if (currency === "GBp") {
    const r = eurPerUnit["GBP"];
    return r ? (price / 100) * r : null;
  }
  const r = eurPerUnit[currency];
  return r ? price * r : null;
}

export function buildSummary(
  assets: Asset[],
  txs: Transaction[],
  quotes: Record<string, Quote | null>,
  eurPerUnit: Record<string, number>,
  settings: Settings,
): Summary {
  const missingPrices: string[] = [];
  const base = assets
    .map((asset) => {
      const { shares, costEur } = holdings(txs.filter((t) => t.asset_id === asset.id));
      const q = quotes[asset.id];
      const priceEur = q ? toEur(q.price, q.currency, eurPerUnit) : null;
      if (shares > 0 && priceEur == null) missingPrices.push(asset.ticker);
      const valueEur = priceEur != null ? shares * priceEur : null;
      return { asset, shares, costEur, priceEur, valueEur, dayChangePct: q?.changePct ?? null };
    })
    .filter((p) => p.shares > 0);

  const investedValueEur = base.reduce((s, p) => s + (p.valueEur ?? p.costEur), 0);
  const investedCostEur = base.reduce((s, p) => s + p.costEur, 0);
  const cashEur = Number(settings.cash_eur) || 0;
  const totalEur = investedValueEur + cashEur;
  const threshold = Number(settings.concentration_pct) || 15;

  const positions: Position[] = base
    .map((p) => {
      const value = p.valueEur ?? p.costEur;
      const weightPct = totalEur > 0 ? (value / totalEur) * 100 : null;
      return {
        ...p,
        avgPriceEur: p.shares > 0 ? p.costEur / p.shares : 0,
        pnlEur: p.valueEur != null ? p.valueEur - p.costEur : null,
        pnlPct: p.valueEur != null && p.costEur > 0 ? ((p.valueEur - p.costEur) / p.costEur) * 100 : null,
        weightPct,
        weightInvestedPct: investedValueEur > 0 ? (value / investedValueEur) * 100 : null,
        overThreshold: weightPct != null && weightPct > threshold,
      };
    })
    .sort((a, b) => (b.valueEur ?? b.costEur) - (a.valueEur ?? a.costEur));

  const sumBlock = (b: Asset["block"]) =>
    positions.filter((p) => p.asset.block === b).reduce((s, p) => s + (p.valueEur ?? p.costEur), 0);
  const coreValueEur = sumBlock("core");
  const stocksValueEur = sumBlock("stocks");
  const pct = (v: number) => (totalEur > 0 ? (v / totalEur) * 100 : 0);

  return {
    positions,
    investedValueEur,
    investedCostEur,
    pnlEur: investedValueEur - investedCostEur,
    pnlPct: investedCostEur > 0 ? ((investedValueEur - investedCostEur) / investedCostEur) * 100 : null,
    cashEur,
    totalEur,
    coreValueEur,
    stocksValueEur,
    coreWeightPct: pct(coreValueEur),
    stocksWeightPct: pct(stocksValueEur),
    cashWeightPct: pct(cashEur),
    missingPrices,
  };
}
