import { connection } from "next/server";
import { createClient, supabaseConfigured } from "./supabase/server";
import * as demo from "./demo";
import type { Asset, ManualPrice, Settings, Thesis, ThesisNote, Transaction } from "./types";
import { getEurRates, getQuote } from "./prices";
import { buildSummary } from "./portfolio";

export const isDemo = !supabaseConfigured;

const defaultSettings: Settings = { cash_eur: 0, min_cash_eur: 3000, concentration_pct: 15 };

export interface RawData {
  assets: Asset[];
  transactions: Transaction[];
  manualPrices: ManualPrice[];
  settings: Settings;
}

export async function loadRaw(): Promise<RawData> {
  await connection(); // siempre datos frescos por petición
  if (isDemo) {
    return {
      assets: demo.demoAssets,
      transactions: demo.demoTransactions,
      manualPrices: demo.demoManualPrices,
      settings: demo.demoSettings,
    };
  }
  const sb = await createClient();
  const [a, t, m, s] = await Promise.all([
    sb.from("assets").select("*").order("ticker"),
    sb.from("transactions").select("*").order("date", { ascending: false }),
    sb.from("manual_prices").select("*").order("date", { ascending: false }),
    sb.from("settings").select("*").maybeSingle(),
  ]);
  return {
    assets: (a.data ?? []) as Asset[],
    transactions: (t.data ?? []) as Transaction[],
    manualPrices: (m.data ?? []) as ManualPrice[],
    settings: (s.data as Settings | null) ?? defaultSettings,
  };
}

export async function loadSummary() {
  const raw = await loadRaw();
  const quotesArr = await Promise.all(raw.assets.map((a) => getQuote(a, raw.manualPrices)));
  const quotes = Object.fromEntries(raw.assets.map((a, i) => [a.id, quotesArr[i]]));
  const rates = await getEurRates(quotesArr.filter(Boolean).map((q) => q!.currency));
  return { raw, quotes, rates, summary: buildSummary(raw.assets, raw.transactions, quotes, rates, raw.settings) };
}

export async function loadThesis(assetId: string): Promise<{ thesis: Thesis | null; notes: ThesisNote[] }> {
  if (isDemo) {
    return {
      thesis: demo.demoTheses.find((t) => t.asset_id === assetId) ?? null,
      notes: demo.demoNotes.filter((n) => n.asset_id === assetId),
    };
  }
  const sb = await createClient();
  const [t, n] = await Promise.all([
    sb.from("theses").select("*").eq("asset_id", assetId).maybeSingle(),
    sb.from("thesis_notes").select("*").eq("asset_id", assetId).order("date", { ascending: false }),
  ]);
  return { thesis: (t.data as Thesis | null) ?? null, notes: (n.data ?? []) as ThesisNote[] };
}

export async function loadAllTheses(): Promise<Thesis[]> {
  if (isDemo) return demo.demoTheses;
  const sb = await createClient();
  const { data } = await sb.from("theses").select("*");
  return (data ?? []) as Thesis[];
}
