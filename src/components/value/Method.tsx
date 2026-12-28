"use client";

import { useState } from "react";
import type { Market, RealPortfolio, Rules } from "@/lib/value/types";
import { DEFAULT_RULES, WEIGHTS, YEARS } from "@/lib/value/engine";
import { type Analyst, type PriceProposal, applyPrices, pricesPrompt, validatePrices } from "@/lib/value/analyst";
import { analystError } from "./Ficha";
import { Section, Slider, day, eur, num, parseNum, pct, signed } from "./bits";

export function Method({ rules, market, real, analyst, today, tickers, saveRules, saveMarket, saveReal, livePrices }: {
  rules: Rules; market: Market; real: RealPortfolio | null; analyst: Analyst | null; today: string; tickers: string[]; livePrices: boolean;
  saveRules: (r: Rules) => Promise<void>; saveMarket: (m: Market) => Promise<void>; saveReal: ((r: RealPortfolio) => Promise<void>) | null;
}) {
  const [r, setR] = useState(rules);
  const dirty = JSON.stringify(r) !== JSON.stringify(rules);
  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-[34px] font-semibold leading-[1.05] tracking-tight sm:text-[44px]">La IA lee, las reglas filtran, tú decides</h1>
        <p className="mt-3 max-w-[62ch] text-[16px] leading-relaxed text-muted">Nada de esto compra ni vende. Es información para pensar mejor, no asesoramiento financiero.</p>
      </section>

      {!livePrices && <Prices {...{ market, analyst, today, tickers, saveMarket }} />}

      <Section title="Tus reglas" note="Decídelas en frío y cámbialas pocas veces. Si las ajustas para que pase la empresa que te gusta, dejan de servir.">
        <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          <Slider id="r-h" label="Rentabilidad anual que exiges" value={r.hurdle} min={0.06} max={0.15} step={0.005} show={pct(r.hurdle, 1)} onChange={(v) => setR({ ...r, hurdle: v })} />
          <Slider id="r-m" label="Descuento mínimo" value={r.baseMargin} min={0} max={0.4} step={0.05} show={pct(r.baseMargin)} onChange={(v) => setR({ ...r, baseMargin: v })} />
          <Slider id="r-f" label="Descuento extra por señal de trampa" value={r.marginPerFlag} min={0} max={0.1} step={0.01} show={pct(r.marginPerFlag)} onChange={(v) => setR({ ...r, marginPerFlag: v })} />
          <Slider id="r-p" label="Caída máxima en el escenario pesimista" value={r.maxPessimisticLoss} min={0.2} max={0.8} step={0.05} show={pct(r.maxPessimisticLoss)} onChange={(v) => setR({ ...r, maxPessimisticLoss: v })} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn min-h-11" disabled={!dirty} onClick={() => saveRules(r)}>Guardar reglas</button>
          <button type="button" className="btn-ghost min-h-11" onClick={() => setR(DEFAULT_RULES)}>Volver a las iniciales</button>
        </div>
      </Section>

      <Section title="Cómo se calcula el valor">
        <ol className="space-y-4 text-[15px] leading-relaxed">
          {[
            ["Punto de partida", "El beneficio por acción sin adornos. Si está inflado o en un pico, la ficha usa otro dato y explica cuál."],
            ["Tres futuros", `Cuánto crece ${YEARS} años y a qué PER se vendería al final, en versión pesimista, central y optimista.`],
            ["Traerlo a hoy", `100 € dentro de ${YEARS} años valen ${num(100 / (1 + rules.hurdle) ** YEARS)} € hoy si exiges un ${pct(rules.hurdle)} anual. Se hace lo mismo con el precio final y con los dividendos.`],
            ["Una sola cifra", `El central cuenta un ${pct(WEIGHTS.base)} y los otros dos un ${pct(WEIGHTS.pess)} cada uno.`],
            ["Margen de seguridad", "Solo interesa bastante por debajo de esa cifra, porque los supuestos fallarán. Cuantas más señales de trampa, más descuento."],
          ].map(([t, x]) => <li key={t}><strong>{t}.</strong> <span className="text-muted">{x}</span></li>)}
        </ol>
      </Section>

      <Section title="Lo que este sistema no puede saber">
        <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted">
          <li>Los escenarios son supuestos. Un punto más o menos de crecimiento mueve el valor alrededor de un 5 %.</li>
          <li>Probarlo con noticias pasadas engaña, porque la IA puede recordar el desenlace. Solo cuenta lo que se anote desde ahora.</li>
          <li>Una cartera value se juzga en años. Al principio solo verás si analizas con orden, no si ganas dinero.</li>
          <li>Los precios van en dólares: el cambio con el euro también te hará ganar o perder.</li>
          <li>Con acciones, cada venta con ganancia tributa como ahorro. Entre fondos puedes traspasar sin pagar.</li>
        </ul>
      </Section>

      {real && saveReal && <Real real={real} save={saveReal} today={today} />}
    </div>
  );
}

function Prices({ market, analyst, today, tickers, saveMarket }: { market: Market; analyst: Analyst | null; today: string; tickers: string[]; saveMarket: (m: Market) => Promise<void> }) {
  const [rows, setRows] = useState<PriceProposal[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState(tickers[0]);
  const [val, setVal] = useState("");
  const good = rows?.filter((r) => !r.problem) ?? [];
  async function ask() {
    setBusy(true);
    setError("");
    try {
      const v = validatePrices(await analyst!.ask(pricesPrompt(tickers, today)), market, today);
      if (v.length) setRows(v);
      else setError("No ha encontrado precios con fecha y fuente. No se ha cambiado nada.");
    } catch (err) {
      setError(analystError(err));
    } finally {
      setBusy(false);
    }
  }
  async function manual() {
    const n = parseNum(val);
    if (!(n > 0)) return setError("Escribe un precio válido.");
    setError("");
    const next = { ...market, date: today, prices: { ...market.prices } };
    if (key === "VUAA") { next.vuaa = n; next.vuaaDate = today; }
    else if (key === "EURUSD") next.eurusd = n;
    else next.prices[key] = { value: n, date: today };
    try { await saveMarket(next); setVal(""); } catch { setError("No se ha podido guardar."); }
  }
  return (
    <Section title="Precios" note={`Los últimos son del ${day(market.date, true)}. VUAA a ${eur(market.vuaa, 2)} (${day(market.vuaaDate)}) y un euro a ${num(market.eurusd, 2)} $.`}>
      {rows ? (
        <>
          <p className="text-[15px]"><strong>Propuesta de Claude.</strong> Los que tienen un problema no se aplican.</p>
          <ul className="mt-3 divide-y divide-line border-y border-line text-[15px]">
            {rows.map((r) => (
              <li key={r.key} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
                <span><strong>{r.key}</strong> {num(r.before, 2)} → {num(r.after, 2)} <span className="text-muted">({signed(r.after / r.before - 1)})</span></span>
                <span className="text-[13px] text-muted">{r.problem ? <span className="text-warn">{r.problem}</span> : day(r.date)} {r.url && <a href={r.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">Fuente</a>}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn min-h-11" disabled={!good.length} onClick={async () => { try { await saveMarket(applyPrices(market, rows)); setRows(null); } catch { setError("No se ha podido guardar."); } }}>Aplicar {good.length}</button>
            <button type="button" className="btn-ghost min-h-11" onClick={() => setRows(null)}>Descartar</button>
          </div>
        </>
      ) : (
        <>
          {analyst && (
            <div className="mb-5">
              <button type="button" className="btn min-h-11" disabled={busy} onClick={ask}>{busy ? "Buscando precios…" : "Buscar precios con Claude"}</button>
              <p className="mt-2 text-[13px] text-muted">Verás cada precio con su fuente antes de aplicarlo.</p>
            </div>
          )}
          <p className="label">O escríbelo a mano</p>
          <div className="flex flex-wrap items-center gap-2">
            <select id="price-key" aria-label="Qué precio" value={key} onChange={(e) => setKey(e.target.value)} className="field !w-32 !text-[16px]">
              {[...tickers, "VUAA", "EURUSD"].map((t) => <option key={t}>{t}</option>)}
            </select>
            <input id="price-val" aria-label="Precio" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} className="field !w-28 !text-[16px]" placeholder="264,71" />
            <button type="button" className="btn-ghost min-h-11" onClick={manual}>Guardar</button>
          </div>
        </>
      )}
      {error && <p role="alert" className="mt-3 text-[14px] text-down">{error}</p>}
    </Section>
  );
}

function Real({ real, save, today }: { real: RealPortfolio; save: (r: RealPortfolio) => Promise<void>; today: string }) {
  const [v, setV] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  const total = real.items.reduce((s, i) => s + i.eur, 0);
  const changed = Object.keys(v).length > 0;
  return (
    <Section title="Tu cartera real" note={`Foto del ${day(real.date, true)}, ${eur(total)} invertidos. Solo la ves tú. Sirve para calcular el peso de cada idea.`}>
      <div className="grid gap-3 sm:grid-cols-2">
        {real.items.map((i) => (
          <label key={i.label} htmlFor={`real-${i.label}`} className="flex items-center justify-between gap-3 text-[15px]">
            <span className="min-w-0">{i.label} <span className="text-[13px] text-muted">{pct(i.eur / total, 1)}</span></span>
            <span className="flex items-center gap-1.5"><input id={`real-${i.label}`} inputMode="decimal" value={v[i.label] ?? num(i.eur, 2)} onChange={(e) => setV({ ...v, [i.label]: e.target.value })} className="field !w-32 text-right !text-[16px]" /> €</span>
          </label>
        ))}
      </div>
      <button type="button" className="btn mt-4 min-h-11" disabled={!changed} onClick={async () => {
        const items = real.items.map((i) => (v[i.label] === undefined ? i : { ...i, eur: parseNum(v[i.label]) }));
        if (items.some((i) => !(i.eur >= 0))) return setMsg("Revisa los importes: hay alguno que no es un número.");
        try {
          await save({ ...real, date: today, note: "", items, vuaaEur: items.find((i) => i.label === "VUAA")?.eur ?? 0 });
          setV({});
          setMsg("Guardado.");
        } catch { setMsg("No se ha podido guardar."); }
      }}>Guardar cartera</button>
      {msg && <p role="status" className="mt-2 text-[14px] text-muted">{msg}</p>}
    </Section>
  );
}
