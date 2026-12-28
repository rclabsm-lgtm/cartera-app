"use client";

import { useState } from "react";
import type { BreakerState, Company, DecisionKind, Market, RealPortfolio, Rules, ScenarioKey, ThesisReview } from "@/lib/value/types";
import { type Evaluation, type PaperSummary, YEARS, paperLimit, realWeight, scenarioReturn, scenarioValue } from "@/lib/value/engine";
import { companies } from "@/lib/value/companies";
import { verdictText } from "@/lib/value/journal";
import { type Analyst, reviewPrompt, validateReview } from "@/lib/value/analyst";
import { Section, Slider, VerdictTag, YearBars, day, eur, num, parseNum, pct, signed, usd, usd2 } from "./bits";

const names: Record<ScenarioKey, string> = { pess: "Pesimista", base: "Central", opt: "Optimista" };
const keys: ScenarioKey[] = ["pess", "base", "opt"];
const stateText: Record<BreakerState, { label: string; cls: string }> = {
  ok: { label: "No ha ocurrido", cls: "text-muted" },
  duda: { label: "En duda", cls: "text-warn" },
  rota: { label: "Ha ocurrido", cls: "text-down" },
};

export interface FichaProps {
  c: Company;
  e: Evaluation;
  rules: Rules;
  market: Market;
  paper: PaperSummary;
  real: RealPortfolio | null;
  review: ThesisReview | null;
  analyst: Analyst | null;
  today: string;
  back: () => void;
  saveReview: (r: ThesisReview, note: string) => Promise<void>;
  decide: (kind: DecisionKind, reason: string, buyEur?: number) => Promise<void>;
}

export function Ficha(p: FichaProps) {
  const { c, e } = p;
  const last = c.years[c.years.length - 1];
  return (
    <div className="space-y-6">
      <section>
        <button type="button" onClick={p.back} className="-ml-1 flex min-h-11 items-center gap-1 text-[15px] text-muted hover:text-fg">‹ Todas las empresas</button>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-[36px] font-semibold leading-[1.05] tracking-tight sm:text-[48px]">{c.name}</h1>
            <p className="mt-2 text-[16px] text-muted">{c.ticker} · {c.oneLiner}</p>
          </div>
          <div>
            <p className="text-[32px] font-semibold leading-none tracking-tight">{usd2(e.price)}</p>
            <p className="mt-1.5 text-[13px] text-muted">Cierre del {day(e.priceDate, true)}</p>
          </div>
        </div>
      </section>

      <section className="card">
        <VerdictTag v={e.verdict} />
        <p className="mt-1 text-[20px] font-semibold leading-snug tracking-tight">
          {verdictText[e.verdict].short} {e.discount >= 0 ? `Cuesta un ${pct(e.discount)} menos` : `Cuesta un ${pct(-e.discount)} más`} de lo que vale.
        </p>
        <ScenarioBars c={c} e={e} />
        <ul className="mt-6 divide-y divide-line border-t border-line">
          {e.checks.map((k) => (
            <li key={k.id} className="flex gap-3 py-3 text-[15px]">
              <span className={`w-5 shrink-0 font-semibold ${k.ok ? "text-up" : "text-down"}`} aria-label={k.ok ? "Cumple" : "No cumple"}>{k.ok ? "✓" : "✕"}</span>
              <span className="min-w-0"><span className="font-medium">{k.label}.</span> <span className="text-muted">{k.detail}.</span></span>
            </li>
          ))}
        </ul>
      </section>

      <Section title="Lo que ya está pagando el precio" note="Es la pregunta al revés: en vez de adivinar cuánto crecerá, se calcula cuánto tiene que crecer para que el precio de hoy sea justo. Luego decides si te lo crees.">
        <p className="text-[17px] leading-relaxed">
          A {usd2(e.price)}, para ganar un {pct(p.rules.hurdle)} al año su {c.start.kind === "libro" ? "valor contable" : "beneficio por acción"} tiene que crecer un{" "}
          <strong>{pct(e.implied, 1)} anual</strong> durante {YEARS} años. El escenario central supone un {pct(c.scenarios.base.growth)}
          {e.implied > c.scenarios.opt.growth ? " y el optimista se queda corto: el mercado ya da por hecho más que eso." : e.implied > c.scenarios.base.growth ? ", así que el precio es más optimista que la ficha." : ", así que el precio es más pesimista que la ficha."}
        </p>
      </Section>

      <Lab c={c} e={e} hurdle={p.rules.hurdle} />

      <Section title="Por qué cotiza a este precio" note={c.why}>
        <div className="grid gap-6 sm:grid-cols-2">
          {[["A favor", c.pros, "+"], ["En contra", c.cons, "−"]].map(([t, list, sign]) => (
            <div key={t as string}>
              <h3 className="text-[15px] font-semibold">{t as string}</h3>
              <ul className="mt-2 space-y-2 text-[15px] leading-relaxed">
                {(list as string[]).map((x) => <li key={x} className="flex gap-2"><span className="w-3 shrink-0 text-muted">{sign as string}</span><span>{x}</span></li>)}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Breakers {...p} />

      <Section title="Las cuentas" note={`Los importes de caja van en miles de millones de ${{ USD: "dólares", DKK: "coronas danesas", TWD: "dólares de Taiwán", CNY: "yuanes" }[c.accountsCurrency]}. La última columna son los 12 meses hasta ${last.label}.`}>
        <div className="grid gap-8 sm:grid-cols-2">
          <YearBars title="Beneficio por acción" unit={c.accountsCurrency} rows={c.years.map((x) => ({ label: x.label, v: x.eps }))} />
          <YearBars title="Caja libre" unit={`mM ${c.accountsCurrency}`} rows={c.years.map((x) => ({ label: x.label, v: x.fcf }))} />
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 sm:grid-cols-3">
          {([
            ["PER últimos 12 meses", num(c.metrics.pe, 1)], ["PER esperado", num(c.metrics.forwardPe, 1)],
            ["Deuda neta / EBITDA", c.metrics.netDebtToEbitda < 0 ? "Caja neta" : num(c.metrics.netDebtToEbitda, 1)],
            ["Acciones en un año", `${c.metrics.sharesYoY > 0 ? "+" : ""}${num(c.metrics.sharesYoY, 1)} %`],
            ["Retorno del capital", c.metrics.roic == null ? "Sin dato" : `${num(c.metrics.roic)} %`],
            ["Punto de partida", usd2(c.start.value)],
          ] as const).map(([k, v]) => <div key={k}><dt className="text-[13px] text-muted">{k}</dt><dd className="text-[19px] font-semibold tracking-tight">{v}</dd></div>)}
        </dl>
        <p className="mt-4 text-[14px] leading-relaxed text-muted">{c.start.label}: {c.start.why}</p>
        {e.flags.length > 0 && (
          <div className="mt-5 rounded-2xl bg-warn-bg p-4 text-[14px] leading-relaxed text-warn">
            <p className="font-semibold">Señales de trampa: cada una sube 5 puntos el descuento exigido</p>
            <ul className="mt-1.5 space-y-1">{e.flags.map((f) => <li key={f.id}><strong>{f.title}.</strong> {f.detail}</li>)}</ul>
          </div>
        )}
      </Section>

      <Weight c={c} real={p.real} />
      <Decide {...p} />

      <Section title="Fuentes">
        <ul className="space-y-1 text-[15px]">
          {c.sources.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer" className="inline-block py-1.5 underline decoration-line underline-offset-4 hover:decoration-fg">{x.label}</a> <span className="text-[13px] text-muted">{x.date}</span></li>)}
        </ul>
        <p className="mt-3 text-[14px] text-muted">Las cuentas y los precios son datos de esas fuentes. El crecimiento y los múltiplos de cada escenario son supuestos de Claude: discútelos.</p>
      </Section>
    </div>
  );
}

function ScenarioBars({ c, e }: { c: Company; e: Evaluation }) {
  const max = Math.max(e.price, e.values.opt) * 1.04;
  return (
    <div className="mt-5">
      <div className="relative space-y-3">
        {keys.map((k) => (
          <div key={k}>
            <div className="flex items-baseline justify-between gap-3 text-[14px]">
              <span><span className="font-medium">{names[k]}</span> <span className="text-muted">{signed(e.returns[k], 0)} al año</span></span>
              <span className="font-semibold">{usd(e.values[k])}</span>
            </div>
            <div className="relative mt-1.5 h-3 rounded-r bg-line/60">
              <div className={`h-full rounded-r ${k === "base" ? "bg-fg" : "bg-muted/60"}`} style={{ width: `${(e.values[k] / max) * 100}%` }} />
              <div className="absolute -inset-y-1 w-0.5 bg-down" style={{ left: `${(e.price / max) * 100}%` }} title={`Precio: ${usd2(e.price)}`} />
            </div>
            <p className="mt-1 text-[13px] leading-snug text-muted">{c.scenarios[k].why}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[14px] text-muted">
        La línea roja es el precio de hoy. Contando el central el doble que los otros dos, vale <strong className="text-fg">{usd(e.value)}</strong>. Las reglas la dejarían pasar por debajo de <strong className="text-fg">{usd(e.entry)}</strong>.
      </p>
    </div>
  );
}

function Lab({ c, e, hurdle }: { c: Company; e: Evaluation; hurdle: number }) {
  const init = c.scenarios.base;
  const [g, setG] = useState(init.growth);
  const [m, setM] = useState(init.multiple);
  const [r, setR] = useState(hurdle);
  const value = scenarioValue(c, { growth: g, multiple: m }, r);
  const ret = scenarioReturn(c, { growth: g, multiple: m }, e.price);
  const gap = value / e.price - 1;
  const book = c.start.kind === "libro";
  return (
    <Section title="¿Y si tienes razón tú?" note="Mueve los supuestos y mira cuánto cambia el valor. Si un retoque pequeño lo cambia todo, la valoración es frágil.">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {keys.map((k) => {
          const on = g === c.scenarios[k].growth && m === c.scenarios[k].multiple;
          return <button key={k} type="button" aria-pressed={on} onClick={() => { setG(c.scenarios[k].growth); setM(c.scenarios[k].multiple); }} className={`min-h-11 shrink-0 rounded-full border px-4 text-[14px] ${on ? "border-fg bg-fg text-bg" : "border-line"}`}>{names[k]}</button>;
        })}
      </div>
      <div className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-3">
        <Slider id="lab-g" label="Crecimiento anual" value={g} min={-0.15} max={0.4} step={0.01} show={pct(g)} onChange={setG} />
        <Slider id="lab-m" label={book ? "Veces valor contable al vender" : "PER al vender"} value={m} min={book ? 0.8 : 5} max={book ? 2.2 : 40} step={book ? 0.05 : 1} show={num(m, book ? 2 : 0)} onChange={setM} />
        <Slider id="lab-r" label="Rentabilidad que exiges" value={r} min={0.05} max={0.15} step={0.005} show={pct(r, 1)} onChange={setR} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-5" aria-live="polite">
        <div><p className="text-[13px] text-muted">Valdría hoy</p><p className="text-[30px] font-semibold tracking-tight">{usd(value)}</p><p className="text-[14px] text-muted">{signed(gap, 0)} frente al precio</p></div>
        <div><p className="text-[13px] text-muted">Ganarías al año</p><p className="text-[30px] font-semibold tracking-tight">{signed(ret)}</p><p className="text-[14px] text-muted">en dólares, antes de impuestos</p></div>
      </div>
    </Section>
  );
}

function Breakers({ c, review, analyst, today, saveReview }: FichaProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<{ review: ThesisReview; ignored: string[] } | null>(null);
  const shown = draft ? { ...review?.states, ...draft.review.states } : review?.states;
  const since = review?.date ?? "2026-12-24";

  async function ask() {
    setBusy(true);
    setError("");
    try {
      const v = validateReview(await analyst!.ask(reviewPrompt(c, since, today)), c, today);
      if (v) setDraft(v);
      else setError("La respuesta no cumplía el formato y se ha descartado entera. Prueba otra vez.");
    } catch (err) {
      setError(analystError(err));
    } finally {
      setBusy(false);
    }
  }
  function set(id: string, state: BreakerState) {
    void saveReview({ ticker: c.ticker, date: today, summary: review?.summary ?? "", states: { ...review?.states, [id]: { state, evidence: "Marcado por ti", url: "" } } }, `${c.breakers.find((b) => b.id === id)!.text} ${stateText[state].label}.`);
  }
  return (
    <Section title="Qué me haría cambiar de idea" note="Escrito antes de comprar, en frío. Si una de estas cosas ocurre, el veredicto pasa a «Revisar la tesis», cotice como cotice.">
      <ul className="divide-y divide-line border-y border-line">
        {c.breakers.map((b) => {
          const st = shown?.[b.id];
          const state = st?.state ?? "ok";
          return (
            <li key={b.id} className="py-3.5">
              <p className="text-[15px] leading-relaxed">{b.text}</p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
                {draft ? <span className={`text-[14px] font-medium ${stateText[state].cls}`}>{stateText[state].label}</span> : (
                  <label className={`font-medium ${stateText[state].cls}`}>
                    <span className="sr-only">Cambiar estado de: {b.text}</span>
                    <select value={state} onChange={(ev) => set(b.id, ev.target.value as BreakerState)} className="-ml-1 min-h-11 bg-transparent text-[16px] sm:text-[14px]">
                      {(Object.keys(stateText) as BreakerState[]).map((s) => <option key={s} value={s}>{stateText[s].label}</option>)}
                    </select>
                  </label>
                )}
              </div>
              {st?.evidence && <p className="mt-1 text-[14px] text-muted">{st.evidence} {st.url && <a href={st.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">Fuente</a>}</p>}
            </li>
          );
        })}
      </ul>
      {(draft?.review.summary || review?.summary) && <p className="mt-4 text-[15px] leading-relaxed">{draft?.review.summary || review?.summary}</p>}
      {draft ? (
        <div className="mt-4 rounded-2xl bg-bg p-4">
          <p className="text-[15px]"><strong>Es una propuesta de Claude.</strong> Abre las fuentes antes de aceptarla.</p>
          {draft.ignored.map((x) => <p key={x} className="mt-1 text-[14px] text-warn">{x}</p>)}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn min-h-11" onClick={async () => { await saveReview({ ...draft.review, states: { ...review?.states, ...draft.review.states } }, draft.review.summary); setDraft(null); }}>Aceptar</button>
            <button type="button" className="btn-ghost min-h-11" onClick={() => setDraft(null)}>Descartar</button>
          </div>
        </div>
      ) : analyst && (
        <div className="mt-4">
          <button type="button" className="btn min-h-11" disabled={busy} onClick={ask}>{busy ? "Leyendo noticias…" : "Buscar novedades con Claude"}</button>
          <p className="mt-2 text-[13px] text-muted">Busca noticias desde el {day(since)} y las contrasta con estas condiciones. Tarda un poco y gasta de tu plan de Claude.</p>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-[14px] text-down">{error}</p>}
      {review && !draft && <p className="mt-3 text-[13px] text-muted">Última revisión: {day(review.date, true)}</p>}
    </Section>
  );
}

export function analystError(err: unknown): string {
  const code = (err as { code?: string })?.code;
  if (code === "rate_limited") return "Has llegado al límite de uso de Claude por ahora. Prueba más tarde.";
  if (code === "not_granted") return "No has dado permiso para usar Claude en esta página.";
  return "No se ha podido completar la búsqueda. No se ha cambiado nada.";
}

function Weight({ c, real }: { c: Company; real: RealPortfolio | null }) {
  const [amount, setAmount] = useState(250);
  if (!real) return null;
  const w = realWeight(amount, real, c);
  const heavy = w.position > 0.1;
  return (
    <Section title="Cuánto pesaría en tu cartera real" note={`Sobre lo que tienes invertido, con la foto del ${day(real.date, true)}. ${real.note}`}>
      <Slider id="real-amount" label="Si metieras" value={amount} min={0} max={1500} step={50} show={eur(amount)} onChange={setAmount} />
      <div className="mt-2 grid grid-cols-2 gap-4">
        <div><p className="text-[13px] text-muted">{c.name}</p><p className={`text-[30px] font-semibold tracking-tight ${heavy ? "text-warn" : ""}`}>{pct(w.position, 1)}</p></div>
        <div><p className="text-[13px] text-muted">Todas tus acciones</p><p className="text-[30px] font-semibold tracking-tight">{pct(w.stocks, 1)}</p><p className="text-[13px] text-muted">ahora {pct(w.stocksBefore, 1)}</p></div>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        {w.held > 0 && `Ya tienes ${eur(w.held)} directos. `}
        {w.viaIndex >= 1 ? `Además, por tu VUAA ya tienes unos ${eur(w.viaIndex)}: en total estarías en un ${pct(w.effective, 1)}.` : "No la tienes a través de tu VUAA."}
        {heavy && <strong className="text-warn"> Ojo: una sola empresa pasaría del 10 % de tu cartera.</strong>}
      </p>
    </Section>
  );
}

function Decide({ c, e, rules, paper, decide }: FichaProps) {
  const limit = paperLimit(c, companies, paper, rules);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState(String(Math.floor(Math.min(500, limit.eur))));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const passes = e.verdict === "pasa";
  async function go(kind: DecisionKind) {
    const why = reason.trim();
    if (why.length < 10) return setMsg({ ok: false, text: "Escribe el motivo en una frase: es lo que leerás dentro de un año." });
    const n = parseNum(amount);
    if (kind === "compra" && !(n > 0 && n <= limit.eur + 0.5)) return setMsg({ ok: false, text: `Puedes comprar entre 1 € y ${eur(Math.floor(limit.eur))}: ${limit.reason}.` });
    setBusy(true);
    try {
      await decide(kind, why, kind === "compra" ? n : undefined);
      setReason("");
      setMsg({ ok: true, text: kind === "compra" ? "Compra ficticia anotada. No se ha enviado ninguna orden." : "Anotado en el diario." });
    } catch {
      setMsg({ ok: false, text: "No se ha podido guardar. Vuelve a intentarlo." });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Section title="Tu decisión" note="Queda en el diario con el precio de hoy, y se comparará con haber comprado VUAA el mismo día. También las que dejas pasar.">
      <label htmlFor="reason" className="label">Por qué</label>
      <textarea id="reason" value={reason} onChange={(ev) => setReason(ev.target.value)} rows={2} className="field !text-[16px]" placeholder="Me gusta, pero espero a los resultados…" />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => go("pasar")} className="btn min-h-11">Dejarla pasar</button>
        <button type="button" disabled={busy} onClick={() => go("esperar")} className="btn-ghost min-h-11">Esperar</button>
      </div>
      <div className="mt-5 border-t border-line pt-4">
        <p className="text-[15px] font-medium">Comprar con dinero ficticio</p>
        {!passes && <p className="mt-1 text-[14px] text-warn">No pasa las reglas. Puedes hacerlo, pero quedará marcada como excepción para ver si aciertas más tú o el sistema.</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="amount" className="sr-only">Importe en euros</label>
          <span className="flex items-center gap-2"><input id="amount" inputMode="decimal" value={amount} onChange={(ev) => setAmount(ev.target.value)} className="field !w-28 !text-[16px]" /> €</span>
          <button type="button" disabled={busy} onClick={() => go("compra")} className="btn-ghost min-h-11">{passes ? "Comprar en ficticio" : "Comprar como excepción"}</button>
        </div>
        <p className="mt-2 text-[13px] text-muted">Máximo {eur(Math.floor(limit.eur))}: {limit.reason}.</p>
      </div>
      {msg && <p role="status" className={`mt-3 text-[14px] ${msg.ok ? "text-up" : "text-down"}`}>{msg.text}</p>}
    </Section>
  );
}
