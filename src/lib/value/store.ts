import type { JournalEntry, Market, PaperTrade, RealPortfolio, Rules, ThesisReview } from "./types.ts";

// Todo lo que guarda el laboratorio son documentos con un id. Así el mismo componente
// funciona con Supabase, con el navegador (modo demo) o con otro almacén.
export interface DocStore {
  list(): Promise<{ id: string; data: unknown }[]>;
  put(id: string, data: unknown): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface LabData {
  market: Market | null;
  rules: Rules | null;
  real: RealPortfolio | null;
  journal: JournalEntry[];
  trades: PaperTrade[];
  reviews: Record<string, ThesisReview>;
}

export const emptyLab: LabData = { market: null, rules: null, real: null, journal: [], trades: [], reviews: {} };

export function parseDocs(docs: { id: string; data: unknown }[]): LabData {
  const out: LabData = { ...emptyLab, journal: [], trades: [], reviews: {} };
  for (const { id, data } of docs) {
    if (id === "mercado") out.market = data as Market;
    else if (id === "reglas") out.rules = data as Rules;
    else if (id === "cartera") out.real = data as RealPortfolio;
    else if (id.startsWith("diario_")) out.journal.push(data as JournalEntry);
    else if (id.startsWith("op_")) out.trades.push(data as PaperTrade);
    else if (id.startsWith("tesis_")) {
      const r = data as ThesisReview;
      out.reviews[r.ticker] = r;
    }
  }
  out.journal.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return out;
}

/** Almacén en el navegador, para el modo demo. */
export function browserStore(key = "value-lab"): DocStore {
  const read = (): Record<string, unknown> => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}");
    } catch {
      return {};
    }
  };
  const write = (d: Record<string, unknown>) => localStorage.setItem(key, JSON.stringify(d));
  return {
    list: async () => Object.entries(read()).map(([id, data]) => ({ id, data })),
    put: async (id, data) => write({ ...read(), [id]: data }),
    remove: async (id) => {
      const d = read();
      delete d[id];
      write(d);
    },
  };
}
