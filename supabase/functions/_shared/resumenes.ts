// Guarda el total y el vencimiento de los resúmenes de tarjeta que llegan por mail. Lo usan la lectura diaria (gmail) y la
// que entra al instante (gmail-push): si solo lo hiciera la primera, un resumen tardaría un día o más en aparecer.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { Resumen } from "./lectores/tipos.ts";

export async function guardarResumenes(admin: SupabaseClient, userId: string, statements: Resumen[]) {
  let count = 0;
  for (const item of statements) {
    let { data: card } = await admin.from("credit_cards").select("id").eq("user_id", userId).or("provider.eq." + item.provider + ",name.ilike." + item.card.slice(0, 3) + "%").order("created_at").limit(1).maybeSingle();
    if (!card) {
      const created = await admin.from("credit_cards").insert({ user_id: userId, name: item.card, color: item.color, provider: item.provider }).select("id").single();
      card = created.data;
    }
    if (!card) continue;
    // Si ya se leyó el PDF de ese mes, manda el PDF (tiene el detalle completo).
    const { data: fromPdf } = await admin.from("card_statements").select("id").eq("card_id", card.id).eq("month", item.month).eq("source", "pdf").maybeSingle();
    if (fromPdf) continue;
    const { error } = await admin.from("card_statements").upsert({ user_id: userId, card_id: card.id, month: item.month, total: item.total, total_usd: item.total_usd, due_date: item.due_date, source: "gmail" }, { onConflict: "card_id,month" });
    if (!error) count++;
  }
  return count;
}
