import Link from "next/link";
import { loadSummary } from "@/lib/data";
import { importCsv } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { fmtEur, fmtNum, fmtPct, fmtSignedEur, fmtSignedPct, toneClass } from "@/lib/format";


export default async function Posiciones() {
  const { summary: s } = await loadSummary();
  const groups = [
    { key: "core", title: "Núcleo largo plazo" },
    { key: "stocks", title: "Acciones" },
  ] as const;

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight">Posiciones</h1>
          <p className="mt-1 text-[14px] text-muted">
            Invertido {fmtEur(s.investedValueEur)} · Acciones {fmtPct(s.stocksWeightPct)} del total
          </p>
        </div>
        <Link href="/posiciones/nueva" className="btn">
          Añadir
        </Link>
      </div>

      {groups.map((g) => {
        const list = s.positions.filter((p) => p.asset.block === g.key);
        if (!list.length) return null;
        return (
          <section key={g.key}>
            <p className="eyebrow mb-3">{g.title}</p>
            <div className="overflow-hidden rounded-3xl bg-surface">
              <div className="hidden grid-cols-[1.6fr_1fr_1fr_1.2fr_1fr_0.8fr] gap-4 px-6 py-3 text-[12px] text-muted sm:grid">
                <span>Activo</span>
                <span className="text-right">Participaciones</span>
                <span className="text-right">Precio medio</span>
                <span className="text-right">Valor</span>
                <span className="text-right">Rentabilidad</span>
                <span className="text-right">Peso</span>
              </div>
              {list.map((p) => (
                <Link
                  key={p.asset.id}
                  href={`/posiciones/${p.asset.id}`}
                  className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-line px-5 py-4 transition hover:bg-bg/50 sm:grid-cols-[1.6fr_1fr_1fr_1.2fr_1fr_0.8fr] sm:items-center sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="font-medium">{p.asset.ticker}</div>
                    <div className="truncate text-[12px] text-muted">{p.asset.name}</div>
                  </div>
                  <div className="hidden text-right text-[14px] sm:block">{fmtNum(p.shares)}</div>
                  <div className="hidden text-right text-[14px] sm:block">{fmtEur(p.avgPriceEur)}</div>
                  <div className={`text-right text-[15px] ${p.valueEur == null ? "text-muted" : ""}`}>{fmtEur(p.valueEur ?? p.costEur)}</div>
                  <div className={`hidden text-right text-[14px] sm:block ${toneClass(p.pnlEur)}`}>
                    {fmtSignedEur(p.pnlEur)}
                    <div className="text-[12px]">{fmtSignedPct(p.pnlPct)}</div>
                  </div>
                  <div className={`col-span-2 flex justify-between text-[12px] sm:col-span-1 sm:block sm:text-right sm:text-[14px] ${p.overThreshold ? "text-warn" : "text-muted sm:text-fg"}`}>
                    <span className={`sm:hidden ${toneClass(p.pnlPct)}`}>{fmtSignedEur(p.pnlEur)} · {fmtSignedPct(p.pnlPct)}</span>
                    <span>{fmtPct(p.weightPct)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      <details className="card group">
        <summary className="cursor-pointer list-none text-[15px] font-medium">
          Importar operaciones desde CSV <span className="text-muted group-open:hidden">›</span>
        </summary>
        <div className="mt-4 space-y-3 text-[13px] text-muted">
          <p>
            Crea antes cada activo. Formato con cabecera (separador <code>;</code> o <code>,</code>), precio en euros y fecha AAAA-MM-DD:
          </p>
          <pre className="overflow-x-auto rounded-xl bg-bg p-3 text-[12px] text-fg">
{`ticker;fecha;tipo;participaciones;precio_eur;comision_eur
NVDA;2026-10-03;compra;1,5;160,20;0
NVDA;2026-11-12;venta;0,5;170,00;0`}
          </pre>
          <ActionForm action={importCsv} submit="Importar" resetOnSuccess>
            <textarea name="csv" rows={6} className="field font-mono text-[12px]" placeholder="Pega aquí el CSV" />
          </ActionForm>
        </div>
      </details>
    </div>
  );
}
