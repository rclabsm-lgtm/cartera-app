"use server";

import { createClient } from "@/lib/supabase/server";
import { isDemo } from "@/lib/data";

// La RLS de Supabase limita cada fila a su dueño; aquí solo se valida la forma.
const ID = /^(mercado|reglas|cartera|(diario|op|tesis)_[a-z0-9_-]{1,80})$/;

export async function listValueDocs(): Promise<{ id: string; data: unknown }[]> {
  if (isDemo) return [];
  const sb = await createClient();
  const out: { id: string; data: unknown }[] = [];
  // Supabase devuelve como mucho 1.000 filas por consulta
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("value_docs").select("id, data").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

export async function putValueDoc(id: string, data: unknown): Promise<void> {
  if (isDemo) return;
  if (!ID.test(id) || typeof data !== "object" || data === null || JSON.stringify(data).length > 20000) throw new Error("Documento no válido");
  const sb = await createClient();
  const { error } = await sb.from("value_docs").upsert({ id, data, updated_at: new Date().toISOString() }, { onConflict: "user_id,id" });
  if (error) throw new Error(error.message);
}

export async function removeValueDoc(id: string): Promise<void> {
  if (isDemo) return;
  const sb = await createClient();
  const { error } = await sb.from("value_docs").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
