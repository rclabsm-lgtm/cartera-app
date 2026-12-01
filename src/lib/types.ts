export type AssetKind = "stock" | "etf" | "fund";
export type AssetBlock = "core" | "stocks";
export type PriceSource = "yahoo" | "manual";

export interface Asset {
  id: string;
  ticker: string;
  name: string;
  isin: string | null;
  kind: AssetKind;
  block: AssetBlock;
  currency: string;
  price_source: PriceSource;
  price_symbol: string | null;
}

export interface Transaction {
  id: string;
  asset_id: string;
  date: string;
  kind: "buy" | "sell";
  shares: number;
  price_eur: number;
  fee_eur: number;
  broker: string | null;
}

export interface ManualPrice {
  asset_id: string;
  date: string;
  price: number;
}

export interface Thesis {
  asset_id: string;
  why: string;
  breakers: string;
  sell_signals: string;
  review_date: string | null;
}

export interface ThesisNote {
  id: string;
  asset_id: string;
  date: string;
  body: string;
}

export interface Settings {
  cash_eur: number;
  min_cash_eur: number;
  concentration_pct: number;
}

export interface Quote {
  price: number;
  currency: string;
  changePct: number | null; // variación del día
  asOf: string | null;
}
