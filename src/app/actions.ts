"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isDemo } from "@/lib/data";

export type ActionState = { ok?: string; error?: string } | undefined;

const DEMO_MSG = "Modo demo: conecta Supabase para guardar cambios.";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Acepta "1.234,56", "1234,56" o "1234.56". */
const num = (f: FormData, k: string) => parseNumber(str(f, k));
function parseNumber(s: string): number {
  if (!s) return NaN;
  const clean = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  return Number(clean);
}

function done(msg: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

export async function saveAsset(_: ActionState, f: FormData): Promise<ActionState> {
  if (isDemo) return { error: DEMO_MSG };
  const sb = await createClient();
  const id = str(f, "id");
  const ticker = str(f, "ticker").toUpperCase();
  const row = {
    ticker,
    name: str(f, "name") || ticker,
    isin: str(f, "isin") || null,
    kind: str(f, "kind"),
    block: str(f, "block"),
    currency: str(f, "currency").toUpperCase() || "EUR",
    price_source: str(f, "price_source"),
    price_symbol: str(f, "price_symbol") || null,
  };
  if (!ticker) return { error: "Falta el ticker." };
  const { data, error } = id
    ? await sb.from("assets").update(row).eq("id", id).select("id").single()
    : await sb.from("assets").insert(row).select("id").single();
  if (error) return { error: error.message };

  // Primera compra opcional al crear el activo
  const shares = num(f, "shares");
  const price = num(f, "price_eur");
  if (!id && shares > 0 && price >= 0) {
    const { error: e2 } = await sb.from("transactions").insert({
      asset_id: data.id,
      date: str(f, "date") || new Date().toISOString().slice(0, 10),
      kind: "buy",
      shares,
      price_eur: price,
      fee_eur: num(f, "fee_eur") || 0,
      broker: str(f, "broker") || null,
    });
    if (e2) return { error: e2.message };
  }
  if (!id) {
    revalidatePath("/", "layout");
    redirect(`/posiciones/${data.id}`);
  }
  return done("Guardado.");
}

export async function deleteAsset(id: string) {
  if (isDemo) return;
  const sb = await createClient();
  await sb.from("assets").delete().eq("id", id);
  revalidatePath("/", "layout");
  redirect("/posiciones");
}

export async function addTransaction(_: ActionState, f: FormData): Promise<ActionState> {
  if (isDemo) return { error: DEMO_MSG };
  const shares = num(f, "shares");
  const price = num(f, "price_eur");
  if (!(shares > 0) || !(price >= 0)) return { error: "Revisa participaciones y precio." };
  const sb = await createClient();
  const { error } = await sb.from("transactions").insert({
    asset_id: str(f, "asset_id"),
    date: str(f, "date"),
    kind: str(f, "kind") === "sell" ? "sell" : "buy",
    shares,
    price_eur: price,
    fee_eur: num(f, "fee_eur") || 0,
    broker: str(f, "broker") || null,
  });
  return error ? { error: error.message } : done("Operación añadida.");
}

export async function deleteTransaction(id: string) {
  if (isDemo) return;
  const sb = await createClient();
  await sb.from("transactions").delete().eq("id", id);
  revalidatePath("/", "layout");
}

export async function addManualPrice(_: ActionState, f: FormData): Promise<ActionState> {
  if (isDemo) return { error: DEMO_MSG };
  const price = num(f, "price");
  if (!(price > 0)) return { error: "Precio no válido." };
  const sb = await createClient();
  const { error } = await sb
    .from("manual_prices")
    .upsert({ asset_id: str(f, "asset_id"), date: str(f, "date"), price });
  return error ? { error: error.message } : done("Precio guardado.");
}

export async function saveThesis(_: ActionState, f: FormData): Promise<ActionState> {
  if (isDemo) return { error: DEMO_MSG };
  const sb = await createClient();
  const { error } = await sb.from("theses").upsert({
    asset_id: str(f, "asset_id"),
    why: str(f, "why"),
    breakers: str(f, "breakers"),
    sell_signals: str(f, "sell_signals"),
    review_date: str(f, "review_date") || null,
    updated_at: new Date().toISOString(),
  });
  return error ? { error: error.message } : done("Tesis guardada.");
}

export async function addNote(_: ActionState, f: FormData): Promise<ActionState> {
  if (isDemo) return { error: DEMO_MSG };
  const body = str(f, "body");
  if (!body) return { error: "La nota está vacía." };
  const sb = await createClient();
  const { error } = await sb.from("thesis_notes").insert({ asset_id: str(f, "asset_id"), body });
  return error ? { error: error.message } : done("Nota añadida.");
}

export async function saveSettings(_: ActionState, f: FormData): Promise<ActionState> {
  if (isDemo) return { error: DEMO_MSG };
  const sb = await createClient();
  const { error } = await sb.from("settings").upsert({
    cash_eur: num(f, "cash_eur") || 0,
    min_cash_eur: num(f, "min_cash_eur") || 0,
    concentration_pct: num(f, "concentration_pct") || 15,
  });
  return error ? { error: error.message } : done("Ajustes guardados.");
}

/**
 * Importa operaciones desde CSV con cabecera:
 * ticker;fecha;tipo;participaciones;precio_eur;comision_eur
 * (separador ; o ,). El ticker debe existir ya como activo.
 */
export async function importCsv(_: ActionState, f: FormData): Promise<ActionState> {
  if (isDemo) return { error: DEMO_MSG };
  const text = str(f, "csv");
  if (!text) return { error: "Pega el CSV primero." };
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  const sep = lines[0].includes(";") ? ";" : ",";
  const header = lines[0].toLowerCase().split(sep).map((h) => h.trim());
  const idx = (k: string) => header.indexOf(k);
  const need = ["ticker", "fecha", "tipo", "participaciones", "precio_eur"];
  const missing = need.filter((k) => idx(k) < 0);
  if (missing.length) return { error: `Faltan columnas: ${missing.join(", ")}` };

  const sb = await createClient();
  const { data: assets } = await sb.from("assets").select("id,ticker");
  const byTicker = new Map((assets ?? []).map((a) => [a.ticker.toUpperCase(), a.id]));
  const rows = [];
  const unknown = new Set<string>();
  for (const line of lines.slice(1)) {
    const c = line.split(sep).map((x) => x.trim());
    const ticker = c[idx("ticker")].toUpperCase();
    const assetId = byTicker.get(ticker);
    if (!assetId) {
      unknown.add(ticker);
      continue;
    }
    const tipo = c[idx("tipo")].toLowerCase();
    rows.push({
      asset_id: assetId,
      date: c[idx("fecha")],
      kind: tipo.startsWith("v") || tipo === "sell" ? "sell" : "buy",
      shares: parseNumber(c[idx("participaciones")]),
      price_eur: parseNumber(c[idx("precio_eur")]),
      fee_eur: idx("comision_eur") >= 0 ? parseNumber(c[idx("comision_eur")]) || 0 : 0,
    });
  }
  if (unknown.size) return { error: `Crea antes estos activos: ${[...unknown].join(", ")}` };
  if (rows.some((r) => !(r.shares > 0) || !(r.price_eur >= 0) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)))
    return { error: "Hay filas con fecha (AAAA-MM-DD), participaciones o precio no válidos." };
  const { error } = await sb.from("transactions").insert(rows);
  return error ? { error: error.message } : done(`${rows.length} operaciones importadas.`);
}

export async function signIn(_: ActionState, f: FormData): Promise<ActionState> {
  const sb = await createClient();
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const { error } = await sb.auth.signInWithOtp({
    email: str(f, "email"),
    // Solo pueden entrar usuarios creados a mano en Supabase.
    options: { shouldCreateUser: false, emailRedirectTo: `${origin}/auth/callback` },
  });
  return error ? { error: "No se pudo enviar el enlace. ¿Es tu email?" } : { ok: "Te he enviado un enlace de acceso." };
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/login");
}
