import test from "node:test";
import assert from "node:assert/strict";
import { companies, seedMarket } from "../src/lib/value/companies.ts";
import {
  DEFAULT_RULES as R, PAPER_START_EUR, evaluate, flags, impliedGrowth, paperLimit, paperSummary, realWeight, scenarioReturn, scenarioValue, sinceDecision,
} from "../src/lib/value/engine.ts";
import { applyPrices, validatePrices, validateReview } from "../src/lib/value/analyst.ts";
import type { Company, PaperTrade } from "../src/lib/value/types.ts";

const today = "2026-12-28";
const ci = companies.find((c) => c.ticker === "CI")!;
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

// Empresa sencilla para comprobar a mano
const toy: Company = {
  ...ci, ticker: "TOY", dividend: 0, extraPerShare: 0, start: { ...ci.start, value: 10 },
  years: ci.years.map((y) => ({ ...y, eps: 10, fcf: 5 })),
  metrics: { ...ci.metrics, netDebtToEbitda: 0, sharesYoY: 0, sbcToFcf: null },
  scenarios: { pess: { growth: 0, multiple: 10, why: "" }, base: { growth: 0.1, multiple: 10, why: "" }, opt: { growth: 0.1, multiple: 20, why: "" } },
};

test("valor: si crece lo mismo que exiges, vale beneficio por múltiplo", () => {
  near(scenarioValue(toy, toy.scenarios.base, 0.1), 100);
  near(scenarioValue(toy, toy.scenarios.pess, 0.1), 100 / 1.1 ** 5);
  // un dividendo que crece al ritmo exigido suma 5 veces su importe
  near(scenarioValue({ ...toy, dividend: 2 }, toy.scenarios.base, 0.1), 110);
});

test("rentabilidad y crecimiento implícito deshacen la valoración", () => {
  near(scenarioReturn(toy, toy.scenarios.base, 100), 0.1);
  near(impliedGrowth(toy, 100, 0.1), 0.1);
  for (const c of companies) {
    const e = evaluate(c, R, today);
    near(scenarioValue(c, c.scenarios.base, e.returns.base), e.price, 1e-3);
    near(scenarioValue(c, { growth: e.implied, multiple: c.scenarios.base.multiple }, R.hurdle), e.price, 1e-3);
  }
});

test("las reglas: descuento, suelo, tesis, calendario y precio antiguo", () => {
  const v = evaluate(toy, R, today);
  near(v.value, 0.25 * (100 / 1.1 ** 5) + 50 + 50);
  near(v.margin, 0.2);
  const at = (value: number, date = "2026-12-24") => evaluate(toy, R, today, { price: { value, date } }).verdict;
  assert.equal(at(v.entry - 0.01), "pasa");
  assert.equal(at(v.entry + 0.01), "cerca");
  assert.equal(at(v.entry * 1.2), "nada");
  assert.equal(at(50, "2026-12-01"), "datos");
  assert.equal(evaluate({ ...toy, nextEvent: { ...toy.nextEvent, date: "2026-12-30" } }, R, today, { price: { value: 80, date: "2026-12-24" } }).verdict, "esperar");
  const review = { ticker: "TOY", date: today, summary: "", states: { guia: { state: "rota" as const, evidence: "", url: "https://x.es" } } };
  assert.equal(evaluate(toy, R, today, { price: { value: 50, date: "2026-12-24" }, review }).verdict, "revisar");
});

test("el precio de entrada cumple a la vez las dos reglas de precio", () => {
  for (const c of companies) {
    const e = evaluate(c, R, today);
    const at = evaluate(c, R, today, { price: { value: e.entry * 0.999, date: "2026-12-24" } });
    assert.equal(at.verdict, "pasa", c.ticker);
    const over = evaluate(c, R, today, { price: { value: e.entry * 1.001, date: "2026-12-24" } });
    assert.notEqual(over.verdict, "pasa", c.ticker);
  }
});

test("las señales de trampa suben el descuento exigido hasta el máximo", () => {
  const ids = (t: string) => flags(companies.find((c) => c.ticker === t)!).map((f) => f.id);
  assert.deepEqual(ids("CI"), []);
  assert.deepEqual(ids("GOOG"), ["pico", "caja", "sueldos"]);
  assert.deepEqual(ids("BABA"), ["caja", "dilucion"]);
  assert.ok(ids("MU").includes("pico"));
  for (const c of companies) assert.ok(evaluate(c, R, today).margin <= R.maxMargin);
});

test("cartera ficticia: euros, sombra en VUAA y ventas parciales", () => {
  const op = (o: Partial<PaperTrade>): PaperTrade => ({ id: "1", ticker: "CI", date: "2026-12-28", side: "buy", shares: 2, priceUsd: 200, eurusd: 1, vuaa: 100, reason: "", exception: false, ...o });
  const market = { ...seedMarket, eurusd: 1, vuaa: 110, prices: { ...seedMarket.prices, CI: { value: 300, date: "2027-01-10" } } };
  const a = paperSummary([op({})], market);
  near(a.totalEur, PAPER_START_EUR + 200);
  near(a.shadowEur, PAPER_START_EUR + 40);
  const b = paperSummary([op({}), op({ id: "2", side: "sell", shares: 1, priceUsd: 300, vuaa: 110, date: "2027-01-10" })], market);
  near(b.totalEur, PAPER_START_EUR + 200);
  near(b.shadowEur, PAPER_START_EUR + 40);
  near(b.realizedEur, 100);
  near(paperLimit(ci, companies, a, R).eur, 0.1 * a.totalEur - 600);
});

test("decisiones pasadas: se comparan en euros y solo con precios posteriores", () => {
  const e = { id: "", date: today, ticker: "CI", kind: "pasar" as const, priceUsd: 200, eurusd: 1, vuaa: 100, value: 0, reason: "", auto: true };
  assert.equal(sinceDecision(e, seedMarket), null);
  const r = sinceDecision(e, { ...seedMarket, eurusd: 1.1, vuaa: 105, prices: { CI: { value: 220, date: "2027-02-01" } } })!;
  near(r.stock, 0);
  near(r.vuaa, 0.05);
});

test("peso real: suma lo directo y lo que ya tienes en VUAA", () => {
  const w = realWeight(100, { vuaaEur: 500, items: [{ label: "VUAA", eur: 500, stock: false }, { label: "CI", eur: 400, stock: true }] }, { ...ci, indexWeight: 2 });
  near(w.position, 0.5);
  near(w.stocks, 0.5);
  near(w.viaIndex, 10);
  near(w.effective, 0.51);
});

test("la IA no puede inventar condiciones ni romper una tesis sin fuente", () => {
  const r = validateReview({ summary: "x", states: [
    { id: "regulacion", state: "ROTA", evidence: "ley", url: "" },
    { id: "costes", state: "duda", evidence: "86 %", url: "https://x.es/a" },
    { id: "comprar-ya", state: "rota", url: "https://x.es" },
    { id: "guia", state: "raro", url: "javascript:alert(1)" },
  ] }, ci, today)!;
  assert.deepEqual(Object.keys(r.review.states), ["costes", "guia"]);
  assert.equal(r.review.states.guia.state, "ok");
  assert.equal(r.review.states.guia.url, "");
  assert.equal(r.ignored.length, 2);
  assert.equal(validateReview("compra ya", ci, today), null);
});

test("los precios que trae la IA se filtran antes de aplicarse", () => {
  const u = "https://x.es";
  const rows = validatePrices({ prices: [
    { ticker: "CI", value: 270, date: "2026-12-28", url: u },
    { ticker: "PEP", value: 1419, date: "2026-12-28", url: u },
    { ticker: "V", value: 440, date: "2026-12-01", url: u },
    { ticker: "MU", value: 700, date: "2026-12-28" },
    { ticker: "HACK", value: 1, date: "2026-12-28", url: u },
  ], vuaa: { value: 135, date: "2026-12-28", url: u }, eurusd: null }, seedMarket, today);
  assert.deepEqual(rows.filter((r) => !r.problem).map((r) => r.key), ["CI", "VUAA"]);
  assert.equal(rows.length, 5);
  const m = applyPrices(seedMarket, rows);
  assert.equal(m.prices.CI.value, 270);
  assert.equal(m.prices.PEP.value, 141.93);
  assert.equal(m.vuaa, 135);
  assert.equal(m.date, "2026-12-28");
});

test("fichas completas: tres condiciones, fuentes https y ponderación con sentido", () => {
  assert.equal(new Set(companies.map((c) => c.ticker)).size, 14);
  for (const c of companies) {
    assert.ok(c.breakers.length >= 3 && c.pros.length >= 3 && c.cons.length >= 3, c.ticker);
    assert.ok(c.sources.every((s) => s.url.startsWith("https://")));
    const v = evaluate(c, R, today).values;
    assert.ok(v.pess < v.base && v.base < v.opt, c.ticker);
  }
});
