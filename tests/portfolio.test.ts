import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSummary, holdings } from "../src/lib/portfolio.ts";
import type { Asset, Transaction } from "../src/lib/types.ts";

const tx = (p: Partial<Transaction>): Transaction => ({
  id: "x", asset_id: "a", date: "2026-01-01", kind: "buy", shares: 1, price_eur: 100, fee_eur: 0, broker: null, ...p,
});

test("coste medio ponderado con compras, comisión y venta parcial", () => {
  const h = holdings([
    tx({ date: "2026-01-01", shares: 2, price_eur: 100, fee_eur: 2 }),
    tx({ date: "2026-02-01", shares: 2, price_eur: 200 }),
    tx({ date: "2026-03-01", kind: "sell", shares: 1, price_eur: 300 }),
  ]);
  assert.equal(h.shares, 3);
  // coste 602 / 4 = 150,5 por participación; tras vender 1 quedan 3 × 150,5
  assert.ok(Math.abs(h.costEur - 451.5) < 1e-9);
});

test("venderlo todo deja la posición a cero", () => {
  assert.deepEqual(holdings([tx({ shares: 1 }), tx({ kind: "sell", shares: 1, date: "2026-02-01" })]), { shares: 0, costEur: 0 });
});

test("pesos sobre el total con liquidez, conversión USD y aviso de concentración", () => {
  const asset = (id: string, block: Asset["block"], currency: string): Asset => ({
    id, ticker: id.toUpperCase(), name: id, isin: null, kind: "stock", block, currency, price_source: "yahoo", price_symbol: id,
  });
  const s = buildSummary(
    [asset("core", "core", "EUR"), asset("nvda", "stocks", "USD")],
    [tx({ asset_id: "core", shares: 10, price_eur: 70 }), tx({ asset_id: "nvda", shares: 1, price_eur: 150 })],
    {
      core: { price: 80, currency: "EUR", changePct: null, asOf: null },
      nvda: { price: 250, currency: "USD", changePct: null, asOf: null },
    },
    { USD: 0.8 }, // 1 USD = 0,8 EUR → NVDA vale 200 €
    { cash_eur: 200, min_cash_eur: 0, concentration_pct: 15 },
  );
  assert.equal(s.totalEur, 1200);
  const nvda = s.positions.find((p) => p.asset.id === "nvda")!;
  assert.equal(nvda.valueEur, 200);
  assert.ok(Math.abs(nvda.weightPct! - 16.6667) < 1e-3);
  assert.equal(nvda.overThreshold, true);
  assert.equal(s.pnlEur, 1000 - 850);
});
