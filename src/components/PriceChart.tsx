import type { History } from "@/lib/prices";

/** Línea de precio minimalista en SVG, sin ejes: solo máximo, mínimo y extremos. */
export function PriceChart({ history, avgPrice }: { history: History; avgPrice?: number | null }) {
  const { closes, dates } = history;
  if (closes.length < 2) return null;
  const W = 600;
  const H = 180;
  const min = Math.min(...closes, avgPrice ?? Infinity);
  const max = Math.max(...closes, avgPrice ?? -Infinity);
  const span = max - min || 1;
  const x = (i: number) => (i / (closes.length - 1)) * W;
  const y = (v: number) => H - 8 - ((v - min) / span) * (H - 16);
  const d = closes.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(c).toFixed(1)}`).join(" ");
  const up = closes[closes.length - 1] >= closes[0];
  const change = ((closes[closes.length - 1] - closes[0]) / closes[0]) * 100;
  const fmt = (v: number) => v.toLocaleString("es-ES", { maximumFractionDigits: 2 });

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" preserveAspectRatio="none" role="img" aria-label="Evolución del precio">
        {avgPrice != null && history.currency === "EUR" && (
          <line x1={0} x2={W} y1={y(avgPrice)} y2={y(avgPrice)} stroke="var(--muted)" strokeDasharray="4 5" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        )}
        <path d={d} fill="none" stroke={up ? "var(--up)" : "var(--down)"} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-2 flex justify-between text-[12px] text-muted">
        <span>{dates[0]}</span>
        <span>
          Mín {fmt(Math.min(...closes))} · Máx {fmt(Math.max(...closes))} {history.currency} ·{" "}
          <span className={up ? "text-up" : "text-down"}>
            {change > 0 ? "+" : ""}
            {change.toFixed(1)} %
          </span>
        </span>
        <span>{dates[dates.length - 1]}</span>
      </figcaption>
      {avgPrice != null && history.currency === "EUR" && (
        <p className="mt-1 text-[12px] text-muted">La línea discontinua es tu precio medio.</p>
      )}
    </figure>
  );
}
