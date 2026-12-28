// Tipos del Laboratorio Value. La ficha de una empresa tiene un esquema fijo:
// lo que es dato lleva fuente y fecha, y lo que es supuesto está separado en `scenarios`.

export type ScenarioKey = "pess" | "base" | "opt";

export interface Scenario {
  growth: number; // crecimiento anual por acción durante 5 años (0.06 = 6 %)
  multiple: number; // múltiplo al que se vendería en el año 5
  why: string;
}

export interface Source {
  label: string;
  url: string;
  date: string;
}

export interface FiscalYear {
  label: string;
  revenue: number; // miles de millones, en `accountsCurrency`
  eps: number;
  fcf: number; // miles de millones
}

export interface Breaker {
  id: string;
  text: string;
}

export interface Company {
  ticker: string;
  name: string;
  sector: string;
  group: string; // empresas que se mueven juntas
  oneLiner: string;
  price: { value: number; date: string }; // USD
  start: { value: number; label: string; why: string; kind: "beneficio" | "libro" };
  extraPerShare: number; // caja neta por acción que se suma al valor (solo donde se indica)
  dividend: number; // USD por acción y año
  accountsCurrency: "USD" | "DKK" | "TWD" | "CNY";
  years: FiscalYear[]; // del más antiguo al más reciente; el último son los últimos 12 meses
  metrics: {
    pe: number;
    forwardPe: number;
    netDebtToEbitda: number; // negativo = caja neta
    sharesYoY: number; // % de variación del número de acciones
    roic: number | null; // null = no consultado
    sbcToFcf: number | null; // sueldos en acciones / caja libre
  };
  indexWeight: number; // % en el S&P 500, para el solape con VUAA
  scenarios: Record<ScenarioKey, Scenario>;
  why: string; // por qué está barata o cara
  pros: string[];
  cons: string[];
  breakers: Breaker[];
  nextEvent: { date: string; label: string; estimated: boolean };
  sources: Source[];
}

export interface Rules {
  hurdle: number; // rentabilidad anual que exiges
  baseMargin: number; // descuento mínimo sobre el valor
  marginPerFlag: number; // descuento extra por cada señal de alerta
  maxMargin: number;
  maxPessimisticLoss: number; // caída máxima hasta el valor pesimista
  quietDays: number; // no decidir a menos de N días de resultados
  maxPriceAgeDays: number;
  paperMaxPosition: number; // % de la cartera ficticia por empresa
  paperMaxGroup: number; // % por grupo
}

export type BreakerState = "ok" | "duda" | "rota";

export interface ThesisReview {
  ticker: string;
  date: string;
  states: Record<string, { state: BreakerState; evidence: string; url: string }>;
  summary: string;
}

export interface Market {
  date: string;
  eurusd: number;
  vuaa: number; // EUR
  vuaaDate: string;
  prices: Record<string, { value: number; date: string }>;
}

export interface PaperTrade {
  id: string;
  ticker: string;
  date: string;
  side: "buy" | "sell";
  shares: number;
  priceUsd: number;
  eurusd: number;
  vuaa: number;
  reason: string;
  exception: boolean; // compra firmada saltándose una regla
}

export type DecisionKind = "pasar" | "esperar" | "compra" | "venta" | "revision";

export interface JournalEntry {
  id: string;
  date: string;
  ticker: string;
  kind: DecisionKind;
  priceUsd: number;
  eurusd: number;
  vuaa: number;
  value: number; // valor razonable calculado ese día
  reason: string;
  auto: boolean; // la escribió el motor de reglas
}

export interface RealPortfolio {
  date: string;
  items: { label: string; eur: number; stock: boolean }[];
  vuaaEur: number;
  note: string;
}
