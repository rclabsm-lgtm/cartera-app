import { connection } from "next/server";
import { saveAsset } from "@/app/actions";
import { ActionForm } from "@/components/ActionForm";
import { AssetFields } from "@/components/AssetFields";

export default async function Nueva() {
  await connection();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-[32px] font-semibold tracking-tight">Nueva posición</h1>
      <p className="mt-1 text-[14px] text-muted">
        Para acciones de EE. UU. el símbolo es el ticker (NVDA). Para ETF en euros usa el de Xetra (VUAA.DE).
      </p>
      <ActionForm action={saveAsset} submit="Crear posición" className="card mt-8">
        <AssetFields />
        <p className="eyebrow pt-4">Primera compra (opcional)</p>
        <div className="grid gap-4 sm:grid-cols-4">
          <label>
            <span className="label">Fecha</span>
            <input type="date" name="date" defaultValue={today} className="field" />
          </label>
          <label>
            <span className="label">Participaciones</span>
            <input name="shares" inputMode="decimal" className="field" placeholder="3,54" />
          </label>
          <label>
            <span className="label">Precio medio (€)</span>
            <input name="price_eur" inputMode="decimal" className="field" />
          </label>
          <label>
            <span className="label">Comisión (€)</span>
            <input name="fee_eur" inputMode="decimal" className="field" placeholder="0" />
          </label>
        </div>
        <label className="block sm:w-1/2">
          <span className="label">Bróker</span>
          <input name="broker" className="field" placeholder="Revolut" />
        </label>
      </ActionForm>
    </div>
  );
}
