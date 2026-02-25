/**
 * contractSigning – logic for handling contract signing,
 * moving deal to Realizacja pipeline, and creating auto tasks.
 */
import { supabase } from "@/integrations/supabase/client";
import { logDealEvent } from "./dealEventLogger";
import { logTimelineEvent } from "./timelineLogger";
import { detectFinancingTypes, type FinancingType } from "./financingDetection";

const REALIZACJA_PIPELINE_NAME = "Realizacja";
const DO_REALIZACJI_STAGE_NAME = "Do realizacji";

interface ContractSignParams {
  dealId: string;
  clientId?: string | null;
  userId?: string;
  dealTitle?: string;
  paymentType?: any;
  installPlan?: {
    planned_install_window: string | null;
    planned_install_from: string | null;
    planned_install_to: string | null;
    realization_priority: string;
    planned_install_note: string | null;
  };
}

export async function executeContractSigning(params: ContractSignParams) {
  const { dealId, clientId, userId, dealTitle, paymentType, installPlan } = params;

  // Detect if this is a dotacja deal
  const financingTypes = detectFinancingTypes(paymentType);
  const isDotacja = financingTypes.some(ft => ft === 'dotacja_pit' || ft === 'dotacja_prefin');

  // Find Realizacja pipeline and first stage dynamically
  const { data: pipeline } = await supabase.from("pipelines").select("id").eq("name", REALIZACJA_PIPELINE_NAME).maybeSingle();
  const pipelineId = pipeline?.id;
  if (!pipelineId) throw new Error("Pipeline Realizacja not found");

  const { data: stage } = await supabase.from("pipeline_stages").select("id").eq("pipeline_id", pipelineId).eq("name", DO_REALIZACJI_STAGE_NAME).maybeSingle();
  const stageId = stage?.id;
  if (!stageId) throw new Error("Stage 'Do realizacji' not found");

  if (isDotacja) {
    // DOTACJA flow: mark as won, but DON'T move to Realizacja pipeline
    // Instead create subsidy_case and set realization_enabled = false
    await supabase.from("deals").update({
      stage: "won",
      pipeline_id: pipelineId,
      pipeline_stage_id: stageId,
      contract_signed_at: new Date().toISOString(),
      contract_signed_by: userId || null,
      realization_enabled: false,
      ...(installPlan ? {
        planned_install_window: installPlan.planned_install_window,
        planned_install_from: installPlan.planned_install_from,
        planned_install_to: installPlan.planned_install_to,
        realization_priority: installPlan.realization_priority,
        planned_install_note: installPlan.planned_install_note,
      } : {}),
    } as any).eq("id", dealId);

    // Create subsidy_case if not exists
    const { data: existingCase } = await supabase.from("subsidy_cases").select("id").eq("deal_id", dealId).maybeSingle();
    if (!existingCase) {
      await supabase.from("subsidy_cases").insert({ deal_id: dealId, subsidy_stage: "TERMIN_U_OPERATORA" } as any);
    }
  } else {
    // GOTÓWKA flow: existing behavior — move to Realizacja
    await supabase.from("deals").update({
      stage: "won",
      pipeline_id: pipelineId,
      pipeline_stage_id: stageId,
      contract_signed_at: new Date().toISOString(),
      contract_signed_by: userId || null,
      realization_enabled: true,
      ...(installPlan ? {
        planned_install_window: installPlan.planned_install_window,
        planned_install_from: installPlan.planned_install_from,
        planned_install_to: installPlan.planned_install_to,
        realization_priority: installPlan.realization_priority,
        planned_install_note: installPlan.planned_install_note,
      } : {}),
    } as any).eq("id", dealId);
  }

  // 2) Log events
  const targetDesc = isDotacja
    ? "Umowa podpisana — przeniesiono do Dotacji"
    : "Umowa podpisana — przeniesiono do Realizacji";

  await logDealEvent({
    dealId,
    clientId: clientId ?? undefined,
    eventType: "stage_changed",
    description: targetDesc,
    userId,
    metadata: { contract_signed: true, is_dotacja: isDotacja },
  });

  await logTimelineEvent({
    eventType: "deal_stage_changed",
    title: "Umowa podpisana",
    description: `Szansa „${dealTitle || ""}" — ${targetDesc}`,
    clientId,
    dealId,
    entityType: "deal",
    entityId: dealId,
    userId,
    metadata: { contract_signed: true, is_dotacja: isDotacja },
  });

  // Also log a status_change activity
  await supabase.from("activities").insert({
    deal_id: dealId,
    client_id: clientId || null,
    activity_type: "status_change" as any,
    title: targetDesc,
    created_by: userId || null,
  });

  // 3) Create realization auto tasks (only for gotówka)
  if (!isDotacja) {
    await createRealizationAutoTasks(dealId, clientId, userId, paymentType);
  }
}

async function createRealizationAutoTasks(
  dealId: string,
  clientId?: string | null,
  userId?: string,
  paymentType?: any,
) {
  // Load active templates
  const { data: templates } = await supabase
    .from("realization_auto_task_templates")
    .select("*")
    .eq("is_active", true)
    .order("sort_order");

  if (!templates || templates.length === 0) return;

  // Detect financing types
  const financingTypes = detectFinancingTypes(paymentType);
  const financingSet = new Set(financingTypes);

  // Filter templates by financing match
  const matching = templates.filter((t: any) => {
    const tFinancing: string[] = t.financing_types ?? [];
    if (tFinancing.length === 0) return true; // No filter = always match
    return tFinancing.some((ft: string) => financingSet.has(ft as FinancingType));
  });

  // Load existing open tasks for idempotency
  const { data: existing } = await supabase
    .from("activities")
    .select("title, activity_type")
    .eq("deal_id", dealId)
    .eq("status", "open");
  const existingSet = new Set(
    (existing ?? []).map((a: any) => `${a.activity_type}:${a.title}`)
  );

  let created = 0;

  for (const tmpl of matching) {
    const key = `${tmpl.activity_type}:${tmpl.name}`;
    if (existingSet.has(key)) continue; // Idempotent — skip duplicates

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (tmpl.due_offset_days ?? 0));
    const dueDateStr = dueDate.toISOString().split("T")[0];

    await supabase.from("activities").insert({
      deal_id: dealId,
      client_id: clientId || null,
      activity_type: tmpl.activity_type as any,
      title: tmpl.name,
      due_date: dueDateStr,
      due_time: tmpl.due_time ?? "10:00",
      status: "open",
      priority: "medium",
      created_by: userId || null,
      assignee_type: tmpl.assignee_type ?? "group",
      assignee_group_id: tmpl.assignee_group_id || null,
      assignee_user_id: tmpl.assignee_user_id || null,
      assigned_to: tmpl.assignee_type === "user" ? tmpl.assignee_user_id : null,
      scope: "company",
      metadata: { auto_realization: true },
    });
    created++;
  }

  if (created > 0) {
    await logTimelineEvent({
      eventType: "stage_automation",
      title: `Utworzono ${created} zadań startowych Realizacji`,
      description: `Automatycznie utworzono zadania po podpisaniu umowy`,
      clientId,
      dealId,
      entityType: "deal",
      entityId: dealId,
      userId,
      metadata: { auto_tasks_count: created },
    });
  }
}
