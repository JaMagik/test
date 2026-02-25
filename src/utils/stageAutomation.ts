import { supabase } from "@/integrations/supabase/client";
import { detectFinancingTypes, type FinancingType } from "./financingDetection";
import { logDealEvent } from "./dealEventLogger";
import { logTimelineEvent } from "./timelineLogger";

/**
 * Run stage automations when a deal is moved to a new stage.
 * Returns { blocked: boolean; blockMessage?: string } if checklist blocking applies.
 */
export async function runStageAutomation(params: {
  dealId: string;
  stageId: string;
  stageName: string;
  clientId?: string;
  userId?: string;
  paymentType?: any;
}) {
  const { dealId, stageId, stageName, clientId, userId, paymentType } = params;

  // Find automation config for this stage
  const { data: configs } = await supabase
    .from("stage_automation_config")
    .select("*")
    .eq("stage_id", stageId)
    .eq("enabled", true);

  if (!configs || configs.length === 0) return;

  const financingTypes = detectFinancingTypes(paymentType);

  for (const config of configs) {
    if (config.automation_type === 'checklist') {
      await runChecklistAutomation(config, dealId, clientId, userId, financingTypes);
    } else if (config.automation_type === 'tasks') {
      await runTasksAutomation(config, dealId, clientId, userId, financingTypes);
    }
  }
}

async function runChecklistAutomation(
  config: any,
  dealId: string,
  clientId?: string,
  userId?: string,
  financingTypes: FinancingType[] = []
) {
  // Check if checklist already exists for this deal+automation
  const { data: existing } = await supabase
    .from("deal_checklists")
    .select("id")
    .eq("deal_id", dealId)
    .eq("automation_id", config.id)
    .maybeSingle();

  if (existing) return; // Already created

  // Get checklist definitions filtered by financing type
  const { data: definitions } = await supabase
    .from("stage_checklist_definitions")
    .select("*")
    .eq("automation_id", config.id)
    .eq("is_active", true)
    .order("sort_order");

  if (!definitions || definitions.length === 0) return;

  // Filter by financing types
  const filtered = definitions.filter(def => {
    const defTypes = (def.financing_types as string[]) || [];
    if (defTypes.length === 0) return true;
    if (financingTypes.length === 0) return true;
    return financingTypes.some(ft => defTypes.includes(ft));
  });

  if (filtered.length === 0) return;

  // Create checklist instance
  const { data: checklist } = await supabase
    .from("deal_checklists")
    .insert({
      deal_id: dealId,
      automation_id: config.id,
      status: 'pending',
    })
    .select("id")
    .single();

  if (!checklist) return;

  // Create checklist items
  const items = filtered.map((def, idx) => ({
    checklist_id: checklist.id,
    definition_id: def.id,
    title: def.title,
    required: def.required,
    checked: false,
    sort_order: idx,
  }));

  await supabase.from("deal_checklist_items").insert(items);

  // Also create a checklist_task activity + checklist_run
  const dueDate = new Date();
  // If past 09:00 use tomorrow, else today
  if (dueDate.getHours() >= 9) {
    dueDate.setDate(dueDate.getDate() + 1);
  }

  // Find the "Wstępna akceptacja – dokumenty" template for the checklist_run
  const { data: tpl } = await supabase
    .from("checklist_templates")
    .select("id")
    .eq("name", "Wstępna akceptacja – dokumenty")
    .eq("is_active", true)
    .maybeSingle();

  // Create the activity (checklist_task type)
  const { data: activity } = await supabase.from("activities").insert({
    deal_id: dealId,
    client_id: clientId || null,
    activity_type: "task" as any,
    title: "Checklista dokumentów (Wstępna akceptacja)",
    description: `Checklista: ${filtered.length} pozycji do sprawdzenia`,
    due_date: dueDate.toISOString().split("T")[0],
    due_time: "09:00",
    status: "open",
    created_by: userId || null,
    assignee_type: config.default_group_id ? "group" : "user",
    assignee_group_id: config.default_group_id || null,
    metadata: { checklist_id: checklist.id, template_checklist_id: tpl?.id || null },
  }).select("id").single();

  // If we have a template, also create a checklist_run linked to this activity
  if (tpl && activity) {
    const { data: tplItems } = await supabase
      .from("checklist_template_items")
      .select("*")
      .eq("template_id", tpl.id)
      .eq("is_active", true)
      .order("sort_order");

    if (tplItems && tplItems.length > 0) {
      const { data: run } = await supabase.from("checklist_runs").insert({
        deal_id: dealId,
        template_id: tpl.id,
        activity_id: activity.id,
        status: "open",
        created_by: userId || null,
      } as any).select("id").single();

      if (run) {
        const runItems = (tplItems as any[]).map((it, idx) => ({
          run_id: run.id,
          item_id: it.id,
          label: it.label,
          is_required: it.is_required,
          status: "missing",
          sort_order: idx,
        }));
        await supabase.from("checklist_run_items").insert(runItems as any);
      }
    }
  }

  // Log event
  await logDealEvent({
    dealId,
    clientId,
    eventType: "deal_created" as any,
    description: "Utworzono checklistę dokumentów (Wstępna akceptacja)",
    userId,
  });

  await logTimelineEvent({
    eventType: "stage_automation",
    title: "Utworzono checklistę dokumentów (Wstępna akceptacja)",
    description: `${filtered.length} pozycji do sprawdzenia`,
    clientId,
    dealId,
    entityType: "deal",
    entityId: dealId,
    userId,
  });
}

async function runTasksAutomation(
  config: any,
  dealId: string,
  clientId?: string,
  userId?: string,
  financingTypes: FinancingType[] = []
) {
  // Get task definitions
  const { data: definitions } = await supabase
    .from("stage_task_definitions")
    .select("*")
    .eq("automation_id", config.id)
    .eq("is_active", true)
    .order("sort_order");

  if (!definitions || definitions.length === 0) return;

  // Filter by financing types
  const filtered = definitions.filter(def => {
    const defTypes = (def.financing_types as string[]) || [];
    if (defTypes.length === 0) return true;
    if (financingTypes.length === 0) return true;
    return financingTypes.some(ft => defTypes.includes(ft));
  });

  if (filtered.length === 0) return;

  const createdTitles: string[] = [];

  for (const def of filtered) {
    const taskTitle = def.title || def.task_type;

    // Check if identical open task already exists
    const { data: existing } = await supabase
      .from("activities")
      .select("id")
      .eq("deal_id", dealId)
      .eq("status", "open")
      .eq("title", taskTitle)
      .maybeSingle();

    if (existing) continue;

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (def.due_days || 1));

    await supabase.from("activities").insert({
      deal_id: dealId,
      client_id: clientId || null,
      activity_type: "task" as any,
      title: taskTitle,
      status: "open",
      due_date: dueDate.toISOString().split("T")[0],
      due_time: def.due_time || "09:00",
      created_by: userId || null,
      assignee_type: def.group_id ? "group" : "user",
      assignee_group_id: def.group_id || null,
    });

    createdTitles.push(taskTitle);
  }

  if (createdTitles.length > 0) {
    await logDealEvent({
      dealId,
      clientId,
      eventType: "deal_created" as any,
      description: `Utworzono zadania: ${createdTitles.join(", ")}`,
      userId,
    });

    await logTimelineEvent({
      eventType: "stage_automation",
      title: "Utworzono zadania: Gotowy do podpisania",
      description: createdTitles.join(", "),
      clientId,
      dealId,
      entityType: "deal",
      entityId: dealId,
      userId,
    });
  }
}

/**
 * Check if a deal can move to a target stage (checklist blocking).
 * Returns { blocked: boolean; message?: string; checklistId?: string }
 */
export async function checkStageBlock(dealId: string, targetStageId: string) {
  // Find if any automation for a *previous* stage has an incomplete checklist
  // Specifically: look for any deal_checklists linked to this deal that are 'pending'
  // and whose automation's stage blocks the target stage
  
  // Get all pending checklists for this deal
  const { data: pendingChecklists } = await supabase
    .from("deal_checklists")
    .select("id, automation_id, status")
    .eq("deal_id", dealId)
    .eq("status", "pending");

  if (!pendingChecklists || pendingChecklists.length === 0) {
    return { blocked: false };
  }

  // For each pending checklist, check if the target stage is "after" the checklist's stage
  for (const cl of pendingChecklists) {
    // Get the automation config to find its stage
    const { data: config } = await supabase
      .from("stage_automation_config")
      .select("stage_id")
      .eq("id", cl.automation_id)
      .maybeSingle();

    if (!config) continue;

    // Get sort orders
    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, sort_order")
      .in("id", [config.stage_id, targetStageId]);

    if (!stages || stages.length < 2) continue;

    const checklistStage = stages.find(s => s.id === config.stage_id);
    const targetStage = stages.find(s => s.id === targetStageId);

    if (checklistStage && targetStage && targetStage.sort_order > checklistStage.sort_order) {
      // Check if all required items are checked
      const { data: items } = await supabase
        .from("deal_checklist_items")
        .select("id, required, checked")
        .eq("checklist_id", cl.id);

      const requiredUnchecked = (items ?? []).filter(i => i.required && !i.checked);
      if (requiredUnchecked.length > 0) {
        return {
          blocked: true,
          message: `Najpierw ukończ checklistę dokumentów (${requiredUnchecked.length} wymaganych pozycji)`,
          checklistId: cl.id,
        };
      }
    }
  }

  return { blocked: false };
}

/**
 * Get checklist status for a deal (for card display).
 */
export async function getDealChecklistStatus(dealId: string): Promise<{
  hasChecklist: boolean;
  total: number;
  checked: number;
  checklistId?: string;
  status?: string;
} | null> {
  const { data } = await supabase
    .from("deal_checklists")
    .select("id, status")
    .eq("deal_id", dealId)
    .maybeSingle();

  if (!data) return null;

  const { data: items } = await supabase
    .from("deal_checklist_items")
    .select("id, checked")
    .eq("checklist_id", data.id);

  const total = items?.length ?? 0;
  const checked = items?.filter(i => i.checked).length ?? 0;

  return {
    hasChecklist: true,
    total,
    checked,
    checklistId: data.id,
    status: data.status,
  };
}
