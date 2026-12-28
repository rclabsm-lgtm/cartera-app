import type { Metadata } from "next";
import { isDemo, loadSummary } from "@/lib/data";
import { getEurRates, getQuote } from "@/lib/prices";
import { companies, seedMarket } from "@/lib/value/companies";
import type { Market, RealPortfolio } from "@/lib/value/types";
import type { Asset } from "@/lib/types";
import { AppValueLab } from "@/components/value/AppValueLab";

export const metadata: Metadata = { title: "Value · Cartera" };

const asset = (ticker: string, price_symbol: string, currency: string): Asset => ({
  id: ticker, ticker, name: ticker, isin: null, kind: "stock", block: "stocks", currency, price_source: "yahoo", price_symbol,
});

/** Precios en vivo. Si falta alguno se queda el de la ficha, con su fecha, y las reglas avisan si es viejo. */
async function loadMarket(): Promise<Market | null> {
  const [vuaa, rates, ...quotes] = await Promise.all([
    getQuote(asset("VUAA", "VUAA.DE", "EUR"), []),
    getEurRates(["USD"]),
    ...companies.map((c) => getQuote(asset(c.ticker, c.ticker.replace(".", "-"), "USD"), [])),
  ]);
  if (!vuaa || !rates.USD) return null;
  const prices = { ...seedMarket.prices };
  let date = seedMarket.date;
  companies.forEach((c, i) => {
    const q = quotes[i];
    if (!q?.asOf || q.currency !== "USD") return;
    prices[c.ticker] = { value: q.price, date: q.asOf.slice(0, 10) };
    if (prices[c.ticker].date > date) date = prices[c.ticker].date;
  });
  return { date, eurusd: 1 / rates.USD, vuaa: vuaa.price, vuaaDate: (vuaa.asOf ?? date).slice(0, 10), prices };
}

export default async function ValuePage() {
  const [{ summary }, market] = await Promise.all([loadSummary(), loadMarket()]);
  const eur = (p: (typeof summary.positions)[number]) => p.valueEur ?? p.costEur;
  const real: RealPortfolio | null = summary.positions.length
    ? {
        date: new Date().toISOString().slice(0, 10),
        items: summary.positions.map((p) => ({ label: p.asset.ticker, eur: eur(p), stock: p.asset.block === "stocks" })),
        vuaaEur: summary.positions.filter((p) => p.asset.ticker === "VUAA").reduce((s, p) => s + eur(p), 0),
        note: isDemo ? "Son datos inventados del modo demo." : "",
      }
    : null;
  return <AppValueLab demo={isDemo} market={market} real={real} />;
}
