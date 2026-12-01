import type { Asset, ManualPrice, Settings, Thesis, ThesisNote, Transaction } from "./types";

// Datos de ejemplo inventados para ver la app sin base de datos. No son posiciones reales.
export const demoAssets: Asset[] = [
  { id: "d-vwce", ticker: "VWCE", name: "Vanguard FTSE All-World UCITS ETF Acc", isin: "IE00BK5BQT80", kind: "etf", block: "core", currency: "EUR", price_source: "yahoo", price_symbol: "VWCE.DE" },
  { id: "d-vuaa", ticker: "VUAA", name: "Vanguard S&P 500 UCITS ETF Acc", isin: "IE00BFMXXD54", kind: "etf", block: "core", currency: "EUR", price_source: "yahoo", price_symbol: "VUAA.DE" },
  { id: "d-fund", ticker: "FONDO", name: "Fondo europeo de ejemplo", isin: null, kind: "fund", block: "core", currency: "EUR", price_source: "manual", price_symbol: null },
  { id: "d-aapl", ticker: "AAPL", name: "Apple", isin: "US0378331005", kind: "stock", block: "stocks", currency: "USD", price_source: "yahoo", price_symbol: "AAPL" },
  { id: "d-msft", ticker: "MSFT", name: "Microsoft", isin: "US5949181045", kind: "stock", block: "stocks", currency: "USD", price_source: "yahoo", price_symbol: "MSFT" },
];

const tx = (id: string, asset_id: string, date: string, shares: number, price_eur: number): Transaction => ({
  id, asset_id, date, kind: "buy", shares, price_eur, fee_eur: 0, broker: "Ejemplo",
});

export const demoTransactions: Transaction[] = [
  tx("t1", "d-vwce", "2025-06-02", 20, 120),
  tx("t2", "d-vuaa", "2025-09-09", 15, 105),
  tx("t3", "d-fund", "2025-03-01", 10, 280),
  tx("t4", "d-aapl", "2025-04-15", 4, 180),
  tx("t5", "d-msft", "2025-05-20", 2, 390),
];

export const demoManualPrices: ManualPrice[] = [
  { asset_id: "d-fund", date: "2026-11-20", price: 300 },
  { asset_id: "d-fund", date: "2026-11-27", price: 304 },
];

export const demoSettings: Settings = { cash_eur: 5000, min_cash_eur: 3000, concentration_pct: 15 };

export const demoTheses: Thesis[] = [
  {
    asset_id: "d-aapl",
    why: "Ejemplo: ecosistema cerrado con clientes muy fieles y servicios que crecen más que el hardware.",
    breakers: "Ejemplo: caída sostenida de ventas de iPhone durante varios trimestres o pérdida de margen en servicios.",
    sell_signals: "Ejemplo: PER muy por encima de su media histórica sin crecimiento que lo justifique.",
    review_date: "2027-02-01",
  },
];

export const demoNotes: ThesisNote[] = [];
