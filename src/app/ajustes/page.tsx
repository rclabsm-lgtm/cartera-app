import { loadRaw, isDemo } from "@/lib/data";
import { saveSettings, signOut } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";


export default async function Ajustes() {
  const { settings } = await loadRaw();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-[32px] font-semibold tracking-tight">Ajustes</h1>
      <ActionForm action={saveSettings} className="card">
        <label className="block">
          <span className="label">Liquidez actual (€)</span>
          <input name="cash_eur" inputMode="decimal" defaultValue={String(settings.cash_eur).replace(".", ",")} className="field" />
        </label>
        <label className="block">
          <span className="label">Liquidez mínima objetivo (€)</span>
          <input name="min_cash_eur" inputMode="decimal" defaultValue={String(settings.min_cash_eur).replace(".", ",")} className="field" />
        </label>
        <label className="block">
          <span className="label">Avisar si una posición pesa más de (%)</span>
          <input name="concentration_pct" inputMode="decimal" defaultValue={String(settings.concentration_pct).replace(".", ",")} className="field" />
        </label>
      </ActionForm>
      <p className="px-1 text-[12px] leading-relaxed text-muted">
        La app muestra datos y avisos para que decidas tú. No da recomendaciones de compra o venta.
      </p>
      {!isDemo && (
        <form action={signOut} className="px-1">
          <button className="btn-ghost">Cerrar sesión</button>
        </form>
      )}
    </div>
  );
}
