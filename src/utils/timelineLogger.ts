import { supabase } from "@/integrations/supabase/client";

export type TimelineEventType =
  | "client_created"
  | "client_updated"
  | "deal_created"
  | "deal_stage_changed"
  | "deal_updated"
  | "activity_created"
  | "activity_updated"
  | "activity_completed"
  | "activity_reopened"
  | "activity_canceled"
  | "document_added"
  | "document_deleted"
  | "note_added"
  | "offer_created"
  | "offer_sent"
  | "offer_accepted"
  | "offer_rejected"
  | "invoice_added"
  | "deal_deferred"
  | "deal_value_changed"
  | "task_completed"
  | "stage_automation"
  | "checklist_item_update"
  | "checklist_completed"
  | "realization_status"
  | "deal_resumed";

export const TIMELINE_EVENT_CONFIG: Record<TimelineEventType, { label: string; icon: string; category: string }> = {
  client_created:      { label: "Utworzono klienta",        icon: "👤", category: "other" },
  client_updated:      { label: "Zaktualizowano klienta",   icon: "✏️", category: "other" },
  deal_created:        { label: "Utworzono transakcję",      icon: "🆕", category: "stages" },
  deal_stage_changed:  { label: "Zmiana etapu",             icon: "📊", category: "stages" },
  deal_updated:        { label: "Zaktualizowano transakcję", icon: "✏️", category: "other" },
  activity_created:    { label: "Utworzono działanie",       icon: "📋", category: "activities" },
  activity_updated:    { label: "Zaktualizowano działanie",  icon: "🔄", category: "activities" },
  activity_completed:  { label: "Wykonano działanie",        icon: "✅", category: "activities" },
  activity_reopened:   { label: "Ponownie otwarto działanie",icon: "🔁", category: "activities" },
  activity_canceled:   { label: "Anulowano działanie",       icon: "🚫", category: "activities" },
  document_added:      { label: "Dodano dokument",           icon: "📎", category: "files" },
  document_deleted:    { label: "Usunięto dokument",         icon: "🗑️", category: "files" },
  note_added:          { label: "Dodano notatkę",            icon: "💬", category: "notes" },
  offer_created:       { label: "Dodano ofertę",             icon: "📄", category: "other" },
  offer_sent:          { label: "Wysłano ofertę",            icon: "📤", category: "other" },
  offer_accepted:      { label: "Zaakceptowano ofertę",      icon: "✅", category: "other" },
  offer_rejected:      { label: "Odrzucono ofertę",          icon: "❌", category: "other" },
  invoice_added:       { label: "Dodano fakturę",            icon: "🧾", category: "files" },
  deal_deferred:       { label: "Odłożono na później",       icon: "⏸️", category: "stages" },
  deal_value_changed:  { label: "Zmiana wartości",           icon: "💰", category: "other" },
  task_completed:      { label: "Wykonano zadanie",          icon: "☑️", category: "activities" },
  stage_automation:    { label: "Automat etapu",              icon: "⚙️", category: "stages" },
  checklist_item_update: { label: "Zmiana statusu pozycji",  icon: "📋", category: "activities" },
  checklist_completed:   { label: "Checklista zakończona",   icon: "✅", category: "activities" },
  realization_status:    { label: "Status realizacji",        icon: "🔧", category: "stages" },
  deal_resumed:          { label: "Wznowiono transakcję",    icon: "▶️", category: "stages" },
};

export interface LogTimelineEventParams {
  eventType: TimelineEventType;
  title?: string;
  description?: string;
  clientId?: string | null;
  dealId?: string | null;
  entityType?: string;
  entityId?: string | null;
  userId?: string | null;
  metadata?: Record<string, any>;
}

export async function logTimelineEvent(params: LogTimelineEventParams) {
  const { eventType, title, description, clientId, dealId, entityType, entityId, userId, metadata } = params;
  const config = TIMELINE_EVENT_CONFIG[eventType];

  await supabase.from("events").insert({
    event_type: eventType,
    title: title || config?.label || eventType,
    description: description || null,
    client_id: clientId || null,
    deal_id: dealId || null,
    entity_type: entityType || null,
    entity_id: entityId || null,
    created_by: userId || null,
    metadata: metadata || {},
  } as any);
}
