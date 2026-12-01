import Link from "next/link";
import { loadAllTheses, loadSummary } from "@/lib/data";
import { AllocationBar } from "@/components/AllocationBar";
import { fmtDate, fmtEur, fmtEur0, fmtPct, fmtSignedEur, fmtSignedPct, isoInDays, toneClass } from "@/lib/format";


export default async function Home() {
  const [{ summary: s, raw }, theses] = await Promise.all([loadSummary(), loadAllTheses()]);
  const threshold = Number(raw.settings.concentration_pct);
  const minCash = Number(raw.settings.min_cash_eur);
  const concentrated = s.positions.filter((p) => p.overThreshold);
  const soon = isoInDays(14);
  const reviews = theses
    .filter((t) => t.review_date && t.review_date <= soon)
    .map((t) => ({ t, asset: raw.assets.find((a) => a.id === t.asset_id) }))
    .filter((r) => r.asset);

  if (!s.positions.length) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-[32px] font-semibold tracking-tight">Empieza por tus posiciones</h1>
        <p className="mt-3 text-muted">Añade lo que tienes y la app calculará valor, rentabilidad y pesos.</p>
        <Link href="/posiciones/nueva" className="btn mt-8">
          Añadir posición
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="pb-4 pt-2 text-center sm:pb-8 sm:pt-6">
        <p className="eyebrow">Valor total</p>
        <h1 className="mt-2 text-[44px] font-semibold leading-none tracking-tight sm:text-[64px]">{fmtEur0(s.totalEur)}</h1>
        <p className={`mt-3 text-[15px] ${toneClass(s.pnlEur)}`}>
          {fmtSignedEur(s.pnlEur)} · {fmtSignedPct(s.pnlPct)}
          <span className="text-muted"> sobre lo invertido</span>
        </p>
      </section>

      {concentrated.length > 0 && (
        <section className="rounded-3xl bg-warn-bg p-5 text-[14px] text-warn">
          {concentrated.map((p) => (
            <p key={p.asset.id}>
              <strong>{p.asset.ticker}</strong> pesa {fmtPct(p.weightPct)} de tu cartera, por encima de tu umbral del {threshold} %.
            </p>
          ))}
        </section>
      )}

      <section className="card">
        <p className="eyebrow mb-5">Reparto</p>
        <AllocationBar
          parts={[
            { label: "Núcleo", value: s.coreValueEur, pct: s.coreWeightPct, tone: "bg-fg" },
            { label: "Acciones", value: s.stocksValueEur, pct: s.stocksWeightPct, tone: "bg-muted" },
            { label: "Liquidez", value: s.cashEur, pct: s.cashWeightPct, tone: "bg-line" },
          ]}
        />
        {s.cashEur < minCash && (
          <p className="mt-5 text-[13px] text-warn">
            La liquidez ({fmtEur0(s.cashEur)}) está por debajo de tu mínimo de {fmtEur0(minCash)}.
          </p>
        )}
      </section>

      <section className="overflow-hidden rounded-3xl bg-surface">
        <div className="flex items-baseline justify-between px-5 pb-2 pt-5 sm:px-6 sm:pt-6">
          <p className="eyebrow">Posiciones</p>
          <Link href="/posiciones" className="text-[13px] text-muted hover:text-fg">
            Ver todas
          </Link>
        </div>
        <ul>
          {s.positions.map((p) => (
            <li key={p.asset.id} className="border-t border-line first:border-t-0">
              <Link href={`/posiciones/${p.asset.id}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-bg/50 sm:px-6">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{p.asset.ticker}</span>
                    {p.overThreshold && <span className="h-1.5 w-1.5 rounded-full bg-warn" title="Por encima del umbral" />}
                  </div>
                  <div className="mt-1.5 h-1 w-full max-w-48 overflow-hidden rounded-full bg-line">
                    <div className={p.overThreshold ? "h-full bg-warn" : "h-full bg-fg"} style={{ width: `${Math.min(100, p.weightPct ?? 0)}%` }} />
                  </div>
                </div>
                <div className="w-16 text-right text-[13px] text-muted">{fmtPct(p.weightPct)}</div>
                <div className="w-28 text-right">
                  <div className={`text-[15px] ${p.valueEur == null ? "text-muted" : ""}`}>{fmtEur(p.valueEur ?? p.costEur)}</div>
                  <div className={`text-[12px] ${toneClass(p.pnlPct)}`}>{fmtSignedPct(p.pnlPct)}</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {reviews.length > 0 && (
        <section className="card">
          <p className="eyebrow mb-3">Tesis que toca revisar</p>
          <ul className="space-y-2 text-[15px]">
            {reviews.map(({ t, asset }) => (
              <li key={t.asset_id} className="flex justify-between">
                <Link href={`/posiciones/${asset!.id}`} className="font-medium hover:underline">
                  {asset!.ticker}
                </Link>
                <span className="text-muted">{fmtDate(t.review_date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.missingPrices.length > 0 && (
        <p className="text-center text-[12px] text-muted">
          Sin precio para {s.missingPrices.join(", ")}: se valoran a coste. Revisa su símbolo o añade un precio manual.
        </p>
      )}
    </div>
  );
}
