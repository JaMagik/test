import { supabase } from "@/integrations/supabase/client";

/**
 * Synchronize procurement items for a deal based on its accepted offers.
 * 
 * Rules:
 * - For each accepted offer, create/maintain 1 active ProcurementItem
 * - If an offer loses "accepted" status, mark its ProcurementItem as is_active=false
 * - Never delete items (preserve history)
 * - Idempotent: safe to call multiple times
 */
export async function syncProcurementItems(dealId: string): Promise<void> {
  // 1. Get all offers for this deal
  const { data: offers } = await supabase
    .from("offers")
    .select("id, title, status")
    .eq("deal_id", dealId);

  if (!offers) return;

  // 2. Get existing procurement items for this deal
  const { data: existing } = await supabase
    .from("procurement_items")
    .select("id, source_offer_id, is_active, status")
    .eq("deal_id", dealId);

  const existingByOffer = new Map<string, any>();
  (existing ?? []).forEach(item => {
    if (item.source_offer_id) {
      existingByOffer.set(item.source_offer_id, item);
    }
  });

  const acceptedOffers = offers.filter(o => o.status === "accepted");
  const acceptedIds = new Set(acceptedOffers.map(o => o.id));

  // 3. Create new items for accepted offers that don't have procurement items yet
  const toInsert = acceptedOffers
    .filter(o => !existingByOffer.has(o.id))
    .map(o => ({
      deal_id: dealId,
      source_offer_id: o.id,
      title: `Towar: ${o.title}`,
      status: "do_zamowienia" as const,
      is_active: true,
    }));

  if (toInsert.length > 0) {
    await supabase.from("procurement_items").insert(toInsert as any);
  }

  // 4. Re-activate items for offers that are accepted again
  const toReactivate = acceptedOffers
    .filter(o => {
      const ex = existingByOffer.get(o.id);
      return ex && !ex.is_active;
    })
    .map(o => existingByOffer.get(o.id).id);

  if (toReactivate.length > 0) {
    await supabase
      .from("procurement_items")
      .update({ is_active: true } as any)
      .in("id", toReactivate);
  }

  // 5. Deactivate items for offers that are no longer accepted
  const toDeactivate = (existing ?? [])
    .filter(item => 
      item.source_offer_id && 
      item.is_active && 
      !acceptedIds.has(item.source_offer_id)
    )
    .map(item => item.id);

  if (toDeactivate.length > 0) {
    await supabase
      .from("procurement_items")
      .update({ is_active: false } as any)
      .in("id", toDeactivate);
  }
}

/**
 * Get procurement items for a deal (active only by default).
 */
export async function getProcurementItems(dealId: string, activeOnly = true) {
  let query = supabase
    .from("procurement_items")
    .select("*")
    .eq("deal_id", dealId)
    .order("created_at");

  if (activeOnly) {
    query = query.eq("is_active", true);
  }

  const { data } = await query;
  return data ?? [];
}

/**
 * Update a single procurement item's status/note/eta.
 */
export async function updateProcurementItem(
  itemId: string,
  updates: {
    status?: string;
    eta_date?: string | null;
    supplier_note?: string | null;
  }
) {
  await supabase
    .from("procurement_items")
    .update(updates as any)
    .eq("id", itemId);
}
