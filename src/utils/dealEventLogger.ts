import { supabase } from "@/integrations/supabase/client";

export type DealEventType = 
  | "client_created"
  | "deal_created"
  | "stage_changed"
  | "attachment_added"
  | "task_completed"
  | "comment_added"
  | "offer_created"
  | "offer_sent"
  | "offer_in_play"
  | "offer_accepted"
  | "offer_rejected"
  | "offer_archived"
  | "offer_deleted"
  | "invoice_added"
  | "deal_deferred"
  | "deal_value_changed"
  | "realization_status";

const EVENT_LABELS: Record<DealEventType, string> = {
  client_created: "Utworzono klienta",
  deal_created: "Utworzono transakcję",
  stage_changed: "Zmiana etapu",
  attachment_added: "Dodano załącznik",
  task_completed: "Wykonano zadanie",
  comment_added: "Dodano komentarz",
  offer_created: "Dodano ofertę",
  offer_sent: "Wysłano ofertę",
  offer_in_play: "Oferta w grze",
  offer_accepted: "Zaakceptowano ofertę",
  offer_rejected: "Odrzucono ofertę",
  offer_archived: "Zarchiwizowano ofertę",
  offer_deleted: "Usunięto ofertę",
  invoice_added: "Dodano fakturę",
  deal_deferred: "Odłożono na później",
  deal_value_changed: "Zmiana wartości",
  realization_status: "Status realizacji",
};

const EVENT_ICONS: Record<DealEventType, string> = {
  client_created: "👤",
  deal_created: "🆕",
  stage_changed: "📊",
  attachment_added: "📎",
  task_completed: "✅",
  comment_added: "💬",
  offer_created: "📄",
  offer_sent: "📤",
  offer_in_play: "⭐",
  offer_accepted: "✅",
  offer_rejected: "❌",
  offer_archived: "🗄",
  offer_deleted: "🗑️",
  invoice_added: "🧾",
  deal_deferred: "⏸️",
  deal_value_changed: "💰",
  realization_status: "🔧",
};

export { EVENT_LABELS, EVENT_ICONS };

export async function logDealEvent(params: {
  dealId: string;
  clientId?: string;
  eventType: DealEventType;
  description?: string;
  userId?: string;
  metadata?: Record<string, any>;
}) {
  const { dealId, clientId, eventType, description, userId, metadata } = params;
  
  await supabase.from("events").insert({
    deal_id: dealId,
    client_id: clientId || null,
    event_type: eventType,
    title: EVENT_LABELS[eventType] || eventType,
    description: description || null,
    created_by: userId || null,
    metadata: metadata || {},
  });
}
