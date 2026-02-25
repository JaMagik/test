import { supabase } from "@/integrations/supabase/client";
import { logDealEvent } from "./dealEventLogger";
import { logTimelineEvent } from "./timelineLogger";

// Mapping: stage name → auto-created task title + due offset in days
const STAGE_TASK_MAP: Record<string, { title: string; dueDays: number }[]> = {
  "Nowy lead": [{ title: "Pierwszy telefon", dueDays: 0 }],
  "Wstępna kwalifikacja": [{ title: "Ustal potrzeby klienta", dueDays: 1 }],
  "Wizja lokalna": [{ title: "Zrób audyt", dueDays: 3 }],
  "Oferta w przygotowaniu": [{ title: "Przygotuj ofertę", dueDays: 2 }],
  // "Oferta wysłana" is handled separately as a phone call — see createOfertaWyslanaFollowUp
  // "Planowanie terminu" is handled separately — see createPlanowanieTerminuTask
  "Follow-up": [{ title: "Ponów kontakt", dueDays: 2 }],
  "Umowa": [{ title: "Przygotuj umowę do podpisu", dueDays: 1 }],
  // Legacy tasks removed — Realizacja now uses Towar/Zamówienia section + stage buttons
  // "Wygrana": [{ title: "Zaplanuj montaż", dueDays: 1 }, { title: "Zamów materiały", dueDays: 2 }],
};

// Goal ID for "Follow-up po ofercie"
const FOLLOW_UP_GOAL_ID = "42e5d3cc-3cea-4243-b23f-b625c86cf248";
// Group ID for "Handlowcy"
const HANDLOWCY_GROUP_ID = "e86f9691-64ea-483e-bad6-bae068e48109";
// Group ID for "Kierownik"
const KIEROWNIK_GROUP_ID = "dc94ae70-4643-4bdc-8cbd-8034af2a3a9f";
// Task title for install confirmation
export const INSTALL_CONFIRM_TASK_TITLE = "Potwierdź termin montażu";
// Phone call title for install confirm reminder
export const INSTALL_CONFIRM_CALL_TITLE = "Telefon: Potwierdź montaż";

/**
 * Create a follow-up phone call for "Oferta wysłana" stage.
 * Idempotent: won't create if an open call with this goal already exists for the deal.
 */
async function createOfertaWyslanaFollowUp(dealId: string, userId?: string) {
  // Check for existing open phone call with the same goal
  const { data: existing } = await supabase
    .from("activities")
    .select("id")
    .eq("deal_id", dealId)
    .eq("activity_type", "call")
    .eq("goal_id", FOLLOW_UP_GOAL_ID)
    .eq("status", "open")
    .maybeSingle();

  if (existing) return; // Already exists — idempotent

  // Get deal's client_id
  const { data: deal } = await supabase
    .from("deals")
    .select("client_id")
    .eq("id", dealId)
    .maybeSingle();

  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 3);
  const dueDateStr = dueDate.toISOString().split("T")[0];

  await supabase.from("activities").insert({
    deal_id: dealId,
    client_id: deal?.client_id || null,
    activity_type: "call" as any,
    title: "Telefon: Follow-up po ofercie",
    goal_id: FOLLOW_UP_GOAL_ID,
    due_date: dueDateStr,
    due_time: "10:00",
    status: "open",
    priority: "medium",
    created_by: userId || null,
    assignee_type: "group",
    assignee_group_id: HANDLOWCY_GROUP_ID,
    scope: "company",
  });

  // Log events
  await logDealEvent({
    dealId,
    clientId: deal?.client_id,
    eventType: "deal_created" as any,
    description: `Utworzono follow-up telefoniczny po ofercie: ${dueDateStr}`,
    userId,
  });

  await logTimelineEvent({
    eventType: "stage_automation",
    title: "Utworzono follow-up telefoniczny po ofercie",
    description: `Termin: ${dueDateStr}, godz. 10:00`,
    clientId: deal?.client_id,
    dealId,
    entityType: "deal",
    entityId: dealId,
    userId,
  });
}

/**
 * Create a "Potwierdź termin montażu" task for "Planowanie terminu" stage.
 * Assigned to Kierownik group. Idempotent.
 */
async function createPlanowanieTerminuTask(dealId: string, userId?: string) {
  // Check for existing open task
  const { data: existing } = await supabase
    .from("activities")
    .select("id")
    .eq("deal_id", dealId)
    .eq("title", INSTALL_CONFIRM_TASK_TITLE)
    .eq("status", "open")
    .maybeSingle();

  if (existing) return; // Idempotent

  const { data: deal } = await supabase
    .from("deals")
    .select("client_id")
    .eq("id", dealId)
    .maybeSingle();

  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 1);
  const dueDateStr = dueDate.toISOString().split("T")[0];

  await supabase.from("activities").insert({
    deal_id: dealId,
    client_id: deal?.client_id || null,
    activity_type: "call" as any,
    title: INSTALL_CONFIRM_TASK_TITLE,
    description: "Zadzwoń do klienta i potwierdź ustalony termin montażu.",
    due_date: dueDateStr,
    due_time: "09:00",
    status: "open",
    priority: "high",
    created_by: userId || null,
    assignee_type: "group",
    assignee_group_id: KIEROWNIK_GROUP_ID,
    scope: "company",
    metadata: { is_install_confirm: true },
  });

  await logDealEvent({
    dealId,
    clientId: deal?.client_id,
    eventType: "deal_created" as any,
    description: `Utworzono zadanie: ${INSTALL_CONFIRM_TASK_TITLE}`,
    userId,
  });

  await logTimelineEvent({
    eventType: "stage_automation",
    title: `Utworzono zadanie: ${INSTALL_CONFIRM_TASK_TITLE}`,
    description: `Termin: ${dueDateStr}, grupa: Kierownik`,
    clientId: deal?.client_id,
    dealId,
    entityType: "deal",
    entityId: dealId,
    userId,
  });
}

export async function createAutoTasks(dealId: string, stageName: string, assignedTo?: string, userId?: string) {
  // Special handling for "Oferta wysłana" — phone call follow-up
  if (stageName === "Oferta wysłana") {
    await createOfertaWyslanaFollowUp(dealId, userId);
    return;
  }

  // Special handling for "Planowanie terminu" — install confirmation task
  if (stageName === "Planowanie terminu") {
    await createPlanowanieTerminuTask(dealId, userId);
    return;
  }

  const tasks = STAGE_TASK_MAP[stageName];
  if (!tasks || tasks.length === 0) return;

  const now = new Date();
  for (const t of tasks) {
    // Idempotency: skip if an open task with same title already exists for this deal
    const { data: existing } = await supabase
      .from("activities")
      .select("id")
      .eq("deal_id", dealId)
      .eq("title", t.title)
      .eq("status", "open")
      .maybeSingle();
    if (existing) continue;

    const dueDate = new Date(now);
    dueDate.setDate(dueDate.getDate() + t.dueDays);
    await supabase.from("activities").insert({
      deal_id: dealId,
      title: t.title,
      due_date: dueDate.toISOString().split("T")[0],
      due_time: "09:00",
      activity_type: "task" as any,
      assigned_to: assignedTo || null,
      is_done: false,
    });
  }
}

/**
 * Ensure exactly 1 open "Telefon: Potwierdź montaż" call exists when:
 * - install_window_from is set AND install_window_confirmed = false
 * If confirmed → close the call. If date changed → update due_date.
 */
export async function ensureInstallConfirmCall(params: {
  dealId: string;
  installFrom: string | null;
  confirmed: boolean;
  userId?: string;
  clientId?: string;
}) {
  const { dealId, installFrom, confirmed, userId, clientId } = params;

  // Find existing open call
  const { data: existing } = await supabase
    .from("activities")
    .select("id, due_date")
    .eq("deal_id", dealId)
    .eq("title", INSTALL_CONFIRM_CALL_TITLE)
    .eq("status", "open")
    .maybeSingle();

  // Case 1: Confirmed → close existing call
  if (confirmed) {
    if (existing) {
      await supabase.from("activities").update({
        status: "canceled",
        canceled_reason: "Termin potwierdzony z klientem",
        canceled_note: "Automatycznie zamknięte po potwierdzeniu okna montażu",
      } as any).eq("id", existing.id);

      await logTimelineEvent({
        eventType: "stage_automation",
        title: "Zamknięto przypomnienie po potwierdzeniu terminu",
        description: `Zadanie "${INSTALL_CONFIRM_CALL_TITLE}" zamknięte automatycznie`,
        clientId,
        dealId,
        entityType: "deal",
        entityId: dealId,
        userId,
      });
    }
    return;
  }

  // Case 2: No date → nothing to do (don't create call without dates)
  if (!installFrom) return;

  // Compute due date: installFrom - 7 days
  const fromDate = new Date(installFrom);
  fromDate.setDate(fromDate.getDate() - 7);
  const dueDateStr = fromDate.toISOString().split("T")[0];

  // Case 3: Existing call → update date if changed
  if (existing) {
    if (existing.due_date !== dueDateStr) {
      await supabase.from("activities").update({
        due_date: dueDateStr,
      } as any).eq("id", existing.id);

      await logTimelineEvent({
        eventType: "stage_automation",
        title: "Zmieniono termin przypomnienia potwierdzenia",
        description: `Nowy termin: ${dueDateStr}`,
        clientId,
        dealId,
        entityType: "deal",
        entityId: dealId,
        userId,
      });
    }
    return;
  }

  // Case 4: No existing call → create one
  await supabase.from("activities").insert({
    deal_id: dealId,
    client_id: clientId || null,
    activity_type: "call" as any,
    title: INSTALL_CONFIRM_CALL_TITLE,
    description: "Zadzwoń do klienta i potwierdź ustalony termin montażu.",
    due_date: dueDateStr,
    due_time: "09:00",
    status: "open",
    priority: "high",
    created_by: userId || null,
    assignee_type: "group",
    assignee_group_id: HANDLOWCY_GROUP_ID,
    scope: "company",
    metadata: { is_install_confirm_call: true },
  });

  await logDealEvent({
    dealId,
    clientId,
    eventType: "deal_created" as any,
    description: `Utworzono: ${INSTALL_CONFIRM_CALL_TITLE} (termin: ${dueDateStr})`,
    userId,
  });

  await logTimelineEvent({
    eventType: "stage_automation",
    title: `Utworzono: ${INSTALL_CONFIRM_CALL_TITLE}`,
    description: `Termin: ${dueDateStr}, godz. 09:00, grupa: Handlowcy`,
    clientId,
    dealId,
    entityType: "deal",
    entityId: dealId,
    userId,
  });
}
