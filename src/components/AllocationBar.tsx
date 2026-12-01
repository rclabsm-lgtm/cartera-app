import { fmtEur0, fmtPct } from "@/lib/format";

export function AllocationBar({ parts }: { parts: { label: string; value: number; pct: number; tone: string }[] }) {
  return (
    <div>
      <div className="flex h-2.5 w-full gap-[3px] overflow-hidden rounded-full">
        {parts
          .filter((p) => p.pct > 0)
          .map((p) => (
            <div key={p.label} className={p.tone} style={{ width: `${p.pct}%` }} />
          ))}
      </div>
      <div className="mt-5 grid grid-cols-3 gap-4">
        {parts.map((p) => (
          <div key={p.label}>
            <div className="flex items-center gap-2 text-[13px] text-muted">
              <span className={`h-2 w-2 rounded-full ${p.tone}`} />
              {p.label}
            </div>
            <div className="mt-1 text-[20px] font-semibold tracking-tight sm:text-[24px]">{fmtPct(p.pct)}</div>
            <div className="text-[13px] text-muted">{fmtEur0(p.value)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
