import type { Asset } from "@/lib/types";

export function AssetFields({ asset }: { asset?: Asset }) {
  return (
    <>
      {asset && <input type="hidden" name="id" value={asset.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          <span className="label">Ticker</span>
          <input name="ticker" required defaultValue={asset?.ticker} className="field uppercase" placeholder="NVDA" />
        </label>
        <label>
          <span className="label">Nombre</span>
          <input name="name" defaultValue={asset?.name} className="field" placeholder="NVIDIA" />
        </label>
        <label>
          <span className="label">Tipo</span>
          <select name="kind" defaultValue={asset?.kind ?? "stock"} className="field">
            <option value="stock">Acción</option>
            <option value="etf">ETF</option>
            <option value="fund">Fondo</option>
          </select>
        </label>
        <label>
          <span className="label">Bloque</span>
          <select name="block" defaultValue={asset?.block ?? "stocks"} className="field">
            <option value="stocks">Acciones</option>
            <option value="core">Núcleo largo plazo</option>
          </select>
        </label>
        <label>
          <span className="label">Precio desde</span>
          <select name="price_source" defaultValue={asset?.price_source ?? "yahoo"} className="field">
            <option value="yahoo">Automático (Yahoo Finance)</option>
            <option value="manual">Manual (fondos)</option>
          </select>
        </label>
        <label>
          <span className="label">Símbolo de cotización</span>
          <input name="price_symbol" defaultValue={asset?.price_symbol ?? ""} className="field" placeholder="NVDA · VUAA.DE · VWCE.DE" />
        </label>
        <label>
          <span className="label">Moneda de cotización</span>
          <input name="currency" defaultValue={asset?.currency ?? "EUR"} className="field uppercase" placeholder="EUR" />
        </label>
        <label>
          <span className="label">ISIN (opcional)</span>
          <input name="isin" defaultValue={asset?.isin ?? ""} className="field uppercase" />
        </label>
      </div>
    </>
  );
}
