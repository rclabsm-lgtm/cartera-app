"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { companies, companyByTicker, seedMarket, slug } from "@/lib/value/companies";
import { DEFAULT_RULES, evaluate, paperSummary } from "@/lib/value/engine";
import type { Analyst } from "@/lib/value/analyst";
import { autoKind, autoReason, localIso, makeEntry } from "@/lib/value/journal";
import { type DocStore, type LabData, emptyLab, parseDocs } from "@/lib/value/store";
import type { DecisionKind, Market, PaperTrade, RealPortfolio, ThesisReview } from "@/lib/value/types";
import { Radar } from "./Radar";
import { Ficha } from "./Ficha";
import { Paper } from "./Paper";
import { Journal } from "./Journal";
import { Method } from "./Method";
import { day } from "./bits";

const tabs = [["empresas", "Empresas"], ["ficticia", "Ficticia"], ["diario", "Diario"], ["reglas", "Reglas"]] as const;

const onHash = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};

export function ValueLab({ store, analyst = null, livePrices = null, realPortfolio = null }: {
  store: DocStore;
  analyst?: Analyst | null;
  livePrices?: Market | null; // en la app los precios llegan solos
  realPortfolio?: RealPortfolio | null; // en la app sale de tus posiciones
}) {
  const [data, setData] = useState<LabData>(emptyLab);
  const [status, setStatus] = useState<"cargando" | "listo" | "error">("cargando");
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => "");
  const now = new Date();
  const today = localIso(now);

  useEffect(() => {
    let alive = true;
    store.list().then(
      (docs) => { if (alive) { setData(parseDocs(docs)); setStatus("listo"); } },
      () => { if (alive) setStatus("error"); },
    );
    return () => { alive = false; };
  }, [store]);

  const market = livePrices ?? data.market ?? seedMarket;
  const rules = useMemo(() => ({ ...DEFAULT_RULES, ...data.rules }), [data.rules]);
  const real = realPortfolio ?? data.real;
  const rows = useMemo(
    () => companies
      .map((c) => ({ c, e: evaluate(c, rules, today, { price: market.prices[c.ticker], review: data.reviews[c.ticker] }) }))
      .sort((a, b) => a.e.toEntry - b.e.toEntry || b.e.discount - a.e.discount),
    [rules, today, market, data.reviews],
  );
  const paper = useMemo(() => paperSummary(data.trades, market), [data.trades, market]);

  const go = useCallback((h: string) => {
    window.location.hash = h;
    window.scrollTo(0, 0);
  }, []);
  const open = useCallback((t: string) => go(slug(t)), [go]);

  /** Guarda primero y pinta después: lo que ves en pantalla está guardado. */
  const put = useCallback(async (docs: { id: string; data: unknown }[]) => {
    for (const d of docs) await store.put(d.id, d.data);
    setData(parseDocs(await store.list()));
  }, [store]);

  const current = companies.find((c) => slug(c.ticker) === hash);
  const tab = tabs.find(([k]) => k === hash)?.[0] ?? "empresas";
  const row = current && rows.find((r) => r.c.ticker === current.ticker);

  async function decide(kind: DecisionKind, reason: string, buyEur?: number) {
    if (!row) return;
    const at = new Date();
    const entry = makeEntry(row.c, row.e, market, kind, reason, false, at);
    const docs: { id: string; data: unknown }[] = [];
    if (kind === "compra" && buyEur) {
      const trade: PaperTrade = {
        id: `op_${entry.date}_${at.getTime().toString(36)}`, ticker: row.c.ticker, date: entry.date, side: "buy",
        shares: (buyEur * market.eurusd) / row.e.price, priceUsd: row.e.price, eurusd: market.eurusd, vuaa: market.vuaa,
        reason, exception: row.e.verdict !== "pasa",
      };
      docs.push({ id: trade.id, data: trade });
    }
    await put([...docs, { id: entry.id, data: entry }]);
  }

  async function sell(ticker: string, reason: string) {
    const pos = paper.positions.find((p) => p.ticker === ticker);
    const r = rows.find((x) => x.c.ticker === ticker);
    if (!pos || !r) return;
    const at = new Date();
    const entry = makeEntry(r.c, r.e, market, "venta", reason, false, at);
    const trade: PaperTrade = {
      id: `op_${entry.date}_${at.getTime().toString(36)}`, ticker, date: entry.date, side: "sell", shares: pos.shares,
      priceUsd: r.e.price, eurusd: market.eurusd, vuaa: market.vuaa, reason, exception: false,
    };
    await put([{ id: trade.id, data: trade }, { id: entry.id, data: entry }]);
  }

  async function saveReview(r: ThesisReview, note: string) {
    const x = rows.find((k) => k.c.ticker === r.ticker)!;
    const entry = makeEntry(x.c, x.e, market, "revision", note || "Revisión sin novedades.", false, new Date());
    await put([{ id: `tesis_${slug(r.ticker)}`, data: r }, { id: entry.id, data: entry }]);
  }

  async function snapshot() {
    const at = new Date();
    await put(rows.map(({ c, e }) => {
      const entry = makeEntry(c, e, market, autoKind(e), autoReason(e), true, at);
      return { id: entry.id, data: entry };
    }));
  }

  if (status === "cargando") return <p className="py-24 text-center text-[15px] text-muted">Cargando tus datos…</p>;

  return (
    <div>
      {status === "error" && <p role="alert" className="mb-5 rounded-2xl bg-warn-bg p-4 text-[14px] text-warn">No se han podido leer tus datos guardados. Ves las fichas, pero no guardes nada hasta recargar la página.</p>}
      <nav aria-label="Secciones" className="mb-7 grid grid-cols-4 rounded-full bg-surface p-1 sm:inline-grid sm:min-w-[440px]">
        {tabs.map(([k, t]) => {
          const on = !current && tab === k;
          return <button key={k} type="button" aria-current={on ? "page" : undefined} onClick={() => go(k)} className={`min-h-11 rounded-full px-1 text-[14px] transition ${on ? "bg-bg font-semibold shadow-sm" : "text-muted hover:text-fg"}`}>{t}</button>;
        })}
      </nav>
      {row ? (
        <Ficha key={row.c.ticker} {...{ c: row.c, e: row.e, rules, market, paper, real, analyst, today, saveReview, decide }} review={data.reviews[row.c.ticker] ?? null} back={() => go("empresas")} />
      ) : tab === "ficticia" ? (
        <Paper {...{ paper, trades: data.trades, market, sell, open }} />
      ) : tab === "diario" ? (
        <Journal entries={data.journal.filter((e) => companyByTicker(e.ticker))} {...{ market, snapshot, open }} doneToday={data.journal.some((e) => e.auto && e.date === today)} />
      ) : tab === "reglas" ? (
        <Method {...{ rules, market, real, analyst, today }} livePrices={!!livePrices} tickers={companies.map((c) => c.ticker)}
          saveRules={(r) => put([{ id: "reglas", data: r }])} saveMarket={(m) => put([{ id: "mercado", data: m }])}
          saveReal={realPortfolio ? null : (r) => put([{ id: "cartera", data: r }])} />
      ) : (
        <Radar rows={rows} open={open} />
      )}
      <p className="mt-8 text-[13px] text-muted">Precios del {day(market.date, true)}. Información para decidir, no una recomendación de compra ni de venta.</p>
    </div>
  );
}
