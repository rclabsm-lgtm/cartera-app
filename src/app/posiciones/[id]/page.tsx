import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSummary, loadThesis } from "@/lib/data";
import { getHistory } from "@/lib/prices";
import { addManualPrice, addNote, addTransaction, deleteAsset, deleteTransaction, saveAsset } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { AssetFields } from "@/components/AssetFields";
import { PriceChart } from "@/components/PriceChart";
import { ThesisForm } from "@/components/ThesisForm";
import { fmtDate, fmtEur, fmtNum, fmtPct, fmtSignedEur, fmtSignedPct, toneClass } from "@/lib/format";


export default async function Ficha({ params }: PageProps<"/posiciones/[id]">) {
  const { id } = await params;
  const { raw, quotes, summary } = await loadSummary();
  const asset = raw.assets.find((a) => a.id === id);
  if (!asset) notFound();
  const [history, { thesis, notes }] = await Promise.all([getHistory(asset, raw.manualPrices), loadThesis(id)]);
  const pos = summary.positions.find((p) => p.asset.id === id);
  const quote = quotes[id];
  const txs = raw.transactions.filter((t) => t.asset_id === id);
  const today = new Date().toISOString().slice(0, 10);

  const stats = [
    { label: "Participaciones", value: fmtNum(pos?.shares ?? 0) },
    { label: "Precio medio", value: fmtEur(pos?.avgPriceEur) },
    { label: "Valor", value: fmtEur(pos?.valueEur) },
    { label: "Rentabilidad", value: `${fmtSignedEur(pos?.pnlEur)}`, sub: fmtSignedPct(pos?.pnlPct), tone: toneClass(pos?.pnlEur) },
    { label: "Peso en la cartera", value: fmtPct(pos?.weightPct), tone: pos?.overThreshold ? "text-warn" : "" },
    { label: "Peso sobre lo invertido", value: fmtPct(pos?.weightInvestedPct) },
  ];

  return (
    <div className="space-y-6">
      <Link href="/posiciones" className="mb-2 inline-block text-[13px] text-muted hover:text-fg">
        ‹ Posiciones
      </Link>

      <section>
        <p className="eyebrow">{asset.block === "core" ? "Núcleo largo plazo" : "Acciones"}</p>
        <h1 className="mt-1 text-[36px] font-semibold tracking-tight sm:text-[44px]">{asset.ticker}</h1>
        <p className="text-[15px] text-muted">{asset.name}</p>
        {quote && (
          <p className="mt-4 text-[22px] font-medium">
            {quote.price.toLocaleString("es-ES", { maximumFractionDigits: 2 })} {quote.currency}
            <span className={`ml-3 text-[15px] ${toneClass(quote.changePct)}`}>{fmtSignedPct(quote.changePct)}</span>
          </p>
        )}
      </section>

      {pos?.overThreshold && (
        <p className="rounded-3xl bg-warn-bg p-5 text-[14px] text-warn">
          Esta posición pesa {fmtPct(pos.weightPct)} del total, por encima de tu umbral del {raw.settings.concentration_pct} %.
        </p>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-surface p-4">
            <div className="text-[12px] text-muted">{s.label}</div>
            <div className={`mt-1 text-[18px] font-medium ${s.tone ?? ""}`}>{s.value}</div>
            {s.sub && <div className={`text-[12px] ${s.tone}`}>{s.sub}</div>}
          </div>
        ))}
      </section>

      {history && (
        <section className="card">
          <p className="eyebrow mb-4">{asset.price_source === "manual" ? "Valor liquidativo" : "Último año"}</p>
          <PriceChart history={history} avgPrice={pos?.avgPriceEur} />
        </section>
      )}

      <section className="card">
        <p className="eyebrow mb-4">Tesis</p>
        <ThesisForm assetId={id} thesis={thesis} />
        <div className="mt-8 border-t border-line pt-6">
          <p className="eyebrow mb-3">Diario de revisiones</p>
          <ActionForm action={addNote} submit="Añadir nota" resetOnSuccess>
            <input type="hidden" name="asset_id" value={id} />
            <textarea name="body" rows={2} className="field" placeholder="Qué ha pasado y qué piensas ahora" />
          </ActionForm>
          {notes.length > 0 && (
            <ul className="mt-5 space-y-4">
              {notes.map((n) => (
                <li key={n.id} className="text-[14px] leading-relaxed">
                  <div className="text-[12px] text-muted">{fmtDate(n.date)}</div>
                  {n.body}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {asset.price_source === "manual" && (
        <section className="card">
          <p className="eyebrow mb-4">Actualizar valor liquidativo</p>
          <ActionForm action={addManualPrice} submit="Guardar precio" resetOnSuccess>
            <input type="hidden" name="asset_id" value={id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                <span className="label">Fecha</span>
                <input type="date" name="date" defaultValue={today} className="field" />
              </label>
              <label>
                <span className="label">Precio ({asset.currency})</span>
                <input name="price" inputMode="decimal" required className="field" />
              </label>
            </div>
          </ActionForm>
        </section>
      )}

      <section className="card">
        <p className="eyebrow mb-4">Operaciones</p>
        {txs.length > 0 && (
          <ul className="mb-6 divide-y divide-line text-[14px]">
            {txs.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-3">
                <span className={`w-16 ${t.kind === "buy" ? "" : "text-down"}`}>{t.kind === "buy" ? "Compra" : "Venta"}</span>
                <span className="flex-1 text-muted">{fmtDate(t.date)}</span>
                <span className="text-right">
                  {fmtNum(Number(t.shares))} × {fmtEur(Number(t.price_eur))}
                </span>
                <form action={deleteTransaction.bind(null, t.id)}>
                  <button className="px-2 text-muted hover:text-down" aria-label="Borrar operación">
                    ×
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addTransaction} submit="Añadir operación" resetOnSuccess>
          <input type="hidden" name="asset_id" value={id} />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            <label>
              <span className="label">Tipo</span>
              <select name="kind" className="field">
                <option value="buy">Compra</option>
                <option value="sell">Venta</option>
              </select>
            </label>
            <label>
              <span className="label">Fecha</span>
              <input type="date" name="date" defaultValue={today} required className="field" />
            </label>
            <label>
              <span className="label">Participaciones</span>
              <input name="shares" inputMode="decimal" required className="field" />
            </label>
            <label>
              <span className="label">Precio (€)</span>
              <input name="price_eur" inputMode="decimal" required className="field" />
            </label>
            <label>
              <span className="label">Comisión (€)</span>
              <input name="fee_eur" inputMode="decimal" className="field" placeholder="0" />
            </label>
          </div>
        </ActionForm>
      </section>

      <details className="card">
        <summary className="cursor-pointer list-none text-[15px] font-medium">Editar activo</summary>
        <div className="mt-5">
          <ActionForm action={saveAsset}>
            <AssetFields asset={asset} />
          </ActionForm>
          <form action={deleteAsset.bind(null, id)} className="mt-6 border-t border-line pt-5">
            <button className="text-[13px] text-down">Borrar activo y sus operaciones</button>
          </form>
        </div>
      </details>
    </div>
  );
}
