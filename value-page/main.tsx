// Página suelta del laboratorio value: los mismos componentes que la app, con los datos
// guardados en la base del artefacto y Claude como analista.
import { createRoot } from "react-dom/client";
import { ValueLab } from "@/components/value/ValueLab";
import type { Analyst } from "@/lib/value/analyst";
import type { DocStore } from "@/lib/value/store";

interface Snap { id: string; data(): unknown }
interface Db {
  doc(p: string): { set(d: unknown): Promise<void>; delete(): Promise<void> };
  collection(p: string): { get(): Promise<{ docs: Snap[] }> };
}
type Sample = { json(input: string, opts?: { webSearch?: boolean }): Promise<unknown>; limits(): Promise<{ webSearch?: boolean }> };
declare global {
  interface Window { claude?: { use(n: string): Promise<unknown> } }
}

const root = createRoot(document.getElementById("app")!);
const timeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("tiempo agotado")), ms))]);

const failing = (why: string): DocStore => {
  const no = () => Promise.reject(new Error(why));
  return { list: no, put: no, remove: no };
};

async function start() {
  const db = (await timeout(window.claude?.use("db") ?? Promise.resolve(null), 10000).catch(() => null)) as Db | null;
  const store: DocStore = db
    ? {
        list: async () => (await timeout(db.collection("value").get(), 10000)).docs.map((d) => ({ id: d.id, data: d.data() })),
        put: (id, data) => db.doc(`value/${id}`).set(data),
        remove: (id) => db.doc(`value/${id}`).delete(),
      }
    : failing("sin base de datos");
  root.render(<ValueLab store={store} />);
  const sample = (await window.claude?.use("sample")) as Sample | null;
  if (!sample || !(await sample.limits()).webSearch) return;
  const analyst: Analyst = { ask: (prompt) => sample.json(prompt, { webSearch: true }) };
  root.render(<ValueLab store={store} analyst={analyst} />);
}
void start();
