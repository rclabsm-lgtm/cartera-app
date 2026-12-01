import { cacheLife } from "next/cache";
import type { Asset, ManualPrice, Quote } from "./types";

// Los precios se guardan en caché y se refrescan como mucho cada 15 minutos.
const PRICE_CACHE = { stale: 300, revalidate: 900, expire: 3600 };
const UA = { "User-Agent": "Mozilla/5.0 (cartera-app)" };

export interface History {
  dates: string[];
  closes: number[];
  currency: string;
}

interface YahooChart {
  quote: Quote;
  history: History;
}

async function yahooChart(symbol: string, range = "1y"): Promise<YahooChart | null> {
  "use cache";
  cacheLife(PRICE_CACHE);
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`,
      { headers: UA },
    );
    if (!res.ok) return null;
    const json = await res.json();
    const r = json?.chart?.result?.[0];
    if (!r?.meta?.regularMarketPrice) return null;
    const ts: number[] = r.timestamp ?? [];
    const raw: (number | null)[] = r.indicators?.quote?.[0]?.close ?? [];
    const dates: string[] = [];
    const closes: number[] = [];
    ts.forEach((t, i) => {
      const c = raw[i];
      if (c != null) {
        dates.push(new Date(t * 1000).toISOString().slice(0, 10));
        closes.push(c);
      }
    });
    const price: number = r.meta.regularMarketPrice;
    const prev = closes.length >= 2 ? closes[closes.length - 2] : null;
    return {
      quote: {
        price,
        currency: r.meta.currency ?? "EUR",
        changePct: prev ? ((closes[closes.length - 1] - prev) / prev) * 100 : null,
        asOf: r.meta.regularMarketTime ? new Date(r.meta.regularMarketTime * 1000).toISOString() : null,
      },
      history: { dates, closes, currency: r.meta.currency ?? "EUR" },
    };
  } catch {
    return null;
  }
}

/** Respaldo para acciones de EE. UU. si Yahoo falla y hay clave de Finnhub. */
async function finnhubQuote(symbol: string): Promise<Quote | null> {
  "use cache";
  cacheLife(PRICE_CACHE);
  const key = process.env.FINNHUB_API_KEY;
  if (!key || symbol.includes(".")) return null;
  try {
    const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${key}`);
    if (!res.ok) return null;
    const j = await res.json();
    if (!j?.c) return null;
    return { price: j.c, currency: "USD", changePct: j.dp ?? null, asOf: j.t ? new Date(j.t * 1000).toISOString() : null };
  } catch {
    return null;
  }
}

export async function getQuote(asset: Asset, manual: ManualPrice[]): Promise<Quote | null> {
  if (asset.price_source === "manual") {
    const mine = manual.filter((m) => m.asset_id === asset.id).sort((a, b) => b.date.localeCompare(a.date));
    if (!mine.length) return null;
    const [last, prev] = mine;
    return {
      price: Number(last.price),
      currency: asset.currency,
      changePct: prev ? ((Number(last.price) - Number(prev.price)) / Number(prev.price)) * 100 : null,
      asOf: last.date,
    };
  }
  const symbol = asset.price_symbol || asset.ticker;
  return (await yahooChart(symbol, "1mo"))?.quote ?? (await finnhubQuote(symbol));
}

export async function getHistory(asset: Asset, manual: ManualPrice[]): Promise<History | null> {
  if (asset.price_source === "manual") {
    const mine = manual.filter((m) => m.asset_id === asset.id).sort((a, b) => a.date.localeCompare(b.date));
    return mine.length ? { dates: mine.map((m) => m.date), closes: mine.map((m) => Number(m.price)), currency: asset.currency } : null;
  }
  return (await yahooChart(asset.price_symbol || asset.ticker, "1y"))?.history ?? null;
}

/** Cuántos EUR vale una unidad de cada divisa (USD, GBP…). */
export async function getEurRates(currencies: string[]): Promise<Record<string, number>> {
  const wanted = [...new Set(currencies.map((c) => (c === "GBp" ? "GBP" : c)).filter((c) => c !== "EUR"))];
  const out: Record<string, number> = {};
  await Promise.all(
    wanted.map(async (c) => {
      const y = await yahooChart(`EUR${c}=X`, "5d");
      if (y?.quote.price) out[c] = 1 / y.quote.price;
    }),
  );
  const missing = wanted.filter((c) => !out[c]);
  if (missing.length) {
    try {
      const res = await fetch(`https://api.frankfurter.app/latest?from=EUR&to=${missing.join(",")}`);
      const j = await res.json();
      for (const c of missing) if (j?.rates?.[c]) out[c] = 1 / j.rates[c];
    } catch {
      /* sin conversión: la posición sale sin precio */
    }
  }
  return out;
}
