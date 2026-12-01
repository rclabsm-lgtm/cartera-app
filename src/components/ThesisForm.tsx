import { saveThesis } from "@/app/actions";
import { ActionForm } from "./ActionForm";
import type { Thesis } from "@/lib/types";

const fields = [
  { name: "why", label: "Por qué la tengo", hint: "La idea en dos o tres frases." },
  { name: "breakers", label: "Qué rompería la tesis", hint: "Hechos concretos que te harían cambiar de opinión." },
  { name: "sell_signals", label: "Cuándo revisaría una venta", hint: "Precio, valoración o eventos que te harían plantearte vender." },
] as const;

export function ThesisForm({ assetId, thesis }: { assetId: string; thesis: Thesis | null }) {
  return (
    <ActionForm action={saveThesis} submit="Guardar tesis">
      <input type="hidden" name="asset_id" value={assetId} />
      {fields.map((f) => (
        <label key={f.name} className="block">
          <span className="label">{f.label}</span>
          <textarea name={f.name} rows={3} defaultValue={thesis?.[f.name] ?? ""} placeholder={f.hint} className="field resize-y leading-relaxed" />
        </label>
      ))}
      <label className="block sm:w-1/2">
        <span className="label">Próxima revisión</span>
        <input type="date" name="review_date" defaultValue={thesis?.review_date ?? ""} className="field" />
      </label>
    </ActionForm>
  );
}
