import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Clock, XCircle, RotateCcw, Plus, ClipboardCheck, ChevronDown, ChevronRight } from "lucide-react";
import { getPriorityConfig } from "@/utils/priorityConfig";
import { cn } from "@/lib/utils";
import { ACTIVITY_TYPE_MAP, DEFAULT_ACTIVITY_CFG } from "@/utils/activityConfig";
import { OutcomeModal, getOutcomeLabel } from "@/components/activities/OutcomeModal";
import { useActivityActions, type PostOutcomeAction } from "@/hooks/useActivityActions";
import { ActivityDetailDialog, type ActivityCalendarEvent } from "@/components/activities/ActivityDetailDialog";
import ActivityQuickForm, { type QuickActivityType } from "@/components/activities/ActivityQuickForm";
import WrongNumberDecisionModal from "@/components/activities/WrongNumberDecisionModal";
import MeasurementOfferModal from "@/components/activities/MeasurementOfferModal";
import EmailOutcomeModal from "@/components/activities/EmailOutcomeModal";
import ChecklistTaskModal from "@/components/activities/ChecklistTaskModal";
import InstallConfirmTaskModal, { type InstallConfirmResult } from "@/components/deals/InstallConfirmTaskModal";
import { INSTALL_CONFIRM_TASK_TITLE } from "@/utils/stageAutoTasks";
import { logDealEvent } from "@/utils/dealEventLogger";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { useAuth } from "@/contexts/AuthContext";

// Legacy auto-task titles that should be hidden in Realizacja pipeline
const LEGACY_TASK_TITLES = [
  "Zamów materiały",
  "Zaplanuj montaż",
  "Zamów towar",
  "Ustal termin montażu",
  "Zlecenie ekipy",
];

interface Props {
  dealId: string | null;
  clientId?: string | null;
  refreshKey?: number;
  onRefresh?: () => void;
  isRealizacja?: boolean;
  stageSortOrder?: number | null;
}

export default function NextActivitiesSection({ dealId, clientId, refreshKey, onRefresh, isRealizacja, stageSortOrder }: Props) {
  const { user } = useAuth();
  const [activities, setActivities] = useState<any[]>([]);
  const [legacyActivities, setLegacyActivities] = useState<any[]>([]);
  const [legacyExpanded, setLegacyExpanded] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [goalLabels, setGoalLabels] = useState<Record<string, string>>({});
  const [outcomeActivity, setOutcomeActivity] = useState<any | null>(null);
  const [detailActivity, setDetailActivity] = useState<ActivityCalendarEvent | null>(null);
  const [quickFormOpen, setQuickFormOpen] = useState(false);
  const [quickFormType, setQuickFormType] = useState<QuickActivityType>("call");
  const [wrongNumberAction, setWrongNumberAction] = useState<PostOutcomeAction | null>(null);
  const [measurementOfferAction, setMeasurementOfferAction] = useState<PostOutcomeAction | null>(null);
  const [emailOutcomeActivity, setEmailOutcomeActivity] = useState<any | null>(null);
  const [checklistActivity, setChecklistActivity] = useState<any | null>(null);
  const [checklistProgress, setChecklistProgress] = useState<Record<string, { done: number; total: number }>>({});
  const [installConfirmActivity, setInstallConfirmActivity] = useState<any | null>(null);
  const [installDeal, setInstallDeal] = useState<{ from: string | null; to: string | null } | null>(null);
  const todayKey = new Date().toISOString().split("T")[0];

  const isChecklistActivity = (a: any) =>
    a.activity_type === "checklist_task" ||
    a.metadata?.template_checklist_id ||
    /^checklist/i.test(a.title || "");

  const isInstallConfirmActivity = (a: any) =>
    a.title === INSTALL_CONFIRM_TASK_TITLE || a.metadata?.is_install_confirm;

  const load = async () => {
    if (!dealId) return;
    const { data } = await supabase
      .from("activities")
      .select("id, title, activity_type, due_date, due_time, priority, status, assigned_to, outcome, outcome_note, canceled_reason, client_id, deal_id, scope, created_by, description, metadata, completed_at, goal_id")
      .eq("deal_id", dealId)
      .eq("status", "open")
      .not("activity_type", "in", '("status_change","file_upload","system")')
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("due_time", { ascending: true, nullsFirst: false })
      .limit(5);
    if (isRealizacja) {
      const legacy = (data ?? []).filter(a => LEGACY_TASK_TITLES.includes(a.title));
      const normal = (data ?? []).filter(a => !LEGACY_TASK_TITLES.includes(a.title));
      setActivities(normal);
      setLegacyActivities(legacy);
    } else {
      setActivities(data ?? []);
      setLegacyActivities([]);
    }

    // Load checklist progress for checklist activities
    const checklistActivities = (data ?? []).filter(isChecklistActivity);
    if (checklistActivities.length > 0) {
      const actIds = checklistActivities.map(a => a.id);
      const { data: runs } = await supabase
        .from("checklist_runs")
        .select("id, activity_id")
        .in("activity_id", actIds);
      if (runs && runs.length > 0) {
        const runIds = runs.map(r => r.id);
        const { data: items } = await supabase
          .from("checklist_run_items")
          .select("run_id, is_required, status")
          .in("run_id", runIds);
        const progress: Record<string, { done: number; total: number }> = {};
        for (const run of runs) {
          const runItems = (items ?? []).filter(i => i.run_id === run.id && i.is_required);
          const done = runItems.filter(i => i.status === "received" || i.status === "verified" || i.status === "not_applicable").length;
          progress[run.activity_id!] = { done, total: runItems.length };
        }
        setChecklistProgress(progress);
      }
    }

    const userIds = [...new Set((data ?? []).map((a: any) => a.assigned_to).filter(Boolean))];
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name; });
      setProfiles(map);
    }

    // Load goal labels
    const goalIds = [...new Set((data ?? []).map((a: any) => a.goal_id).filter(Boolean))];
    if (goalIds.length > 0) {
      const { data: goals } = await supabase.from("activity_goal_definitions").select("id, label").in("id", goalIds);
      const gmap: Record<string, string> = {};
      (goals ?? []).forEach((g: any) => { gmap[g.id] = g.label; });
      setGoalLabels(gmap);
    }
  };

  useEffect(() => { load(); }, [dealId, refreshKey]);

  const refresh = () => { load(); onRefresh?.(); };
  const handlePostAction = (action: PostOutcomeAction) => {
    if (action.type === "wrong_number_decision") setWrongNumberAction(action);
    if (action.type === "measurement_offer_prompt") setMeasurementOfferAction(action);
  };
  const { reopenActivity, markDoneDirect, cancelDirect, applyOutcome, applyEmailOutcome } = useActivityActions(refresh, handlePostAction);

  const handleCheckbox = (activity: any, checked: boolean) => {
    if (!checked) { reopenActivity(activity); return; }
    if (isInstallConfirmActivity(activity)) {
      // Open install confirm modal
      openInstallConfirmModal(activity);
      return;
    }
    if (isChecklistActivity(activity)) {
      setChecklistActivity(activity);
      return;
    }
    if (activity.activity_type === "call" || activity.activity_type === "meeting") {
      setOutcomeActivity(activity);
    } else if (activity.activity_type === "email") {
      setEmailOutcomeActivity(activity);
    } else {
      markDoneDirect(activity, "completed");
    }
  };

  const openInstallConfirmModal = async (activity: any) => {
    // Load deal data for dates
    if (dealId) {
      const { data: deal } = await supabase.from("deals").select("planned_install_from, planned_install_to").eq("id", dealId).maybeSingle();
      setInstallDeal({ from: deal?.planned_install_from ?? null, to: deal?.planned_install_to ?? null });
    }
    setInstallConfirmActivity(activity);
  };

  const handleInstallConfirmResult = async (result: InstallConfirmResult) => {
    if (!installConfirmActivity || !dealId) return;

    if (result.outcome === "confirmed") {
      // Mark task as done, update deal with confirmed dates
      await supabase.from("deals").update({
        planned_install_from: result.from,
        planned_install_to: result.to,
        planned_install_window: "DATE_RANGE",
        install_window_confirmed: true,
      } as any).eq("id", dealId);

      await supabase.from("activities").update({
        status: "done",
        outcome: "confirmed",
        completed_at: new Date().toISOString(),
      } as any).eq("id", installConfirmActivity.id);

      const desc = `Potwierdzono termin montażu: ${result.from} – ${result.to}`;
      await logDealEvent({ dealId, clientId: clientId ?? undefined, eventType: "realization_status" as any, description: desc, userId: user?.id });
      await logTimelineEvent({ eventType: "stage_automation", title: "Termin montażu potwierdzony", description: desc, clientId: clientId ?? undefined, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
    } else {
      // Create follow-up task, mark current as done with outcome
      const outcomeDesc = result.outcome === "not_reached" ? "Nie dodzwoniono się" : "Termin niepotwierdzony";

      await supabase.from("activities").update({
        status: "done",
        outcome: result.outcome,
        outcome_note: result.note || null,
        completed_at: new Date().toISOString(),
      } as any).eq("id", installConfirmActivity.id);

      // Create follow-up
      await supabase.from("activities").insert({
        deal_id: dealId,
        client_id: clientId || null,
        activity_type: "call" as any,
        title: `Follow-up: ${INSTALL_CONFIRM_TASK_TITLE}`,
        description: result.note || `${outcomeDesc} — ponowna próba kontaktu`,
        due_date: result.followUpDate,
        due_time: "09:00",
        status: "open",
        priority: "high",
        created_by: user?.id || null,
        assignee_type: "group",
        assignee_group_id: "dc94ae70-4643-4bdc-8cbd-8034af2a3a9f",
        scope: "company",
        metadata: { is_install_confirm: true },
      });

      const desc = `${outcomeDesc} — follow-up: ${result.followUpDate}`;
      await logDealEvent({ dealId, clientId: clientId ?? undefined, eventType: "realization_status" as any, description: desc, userId: user?.id });
      await logTimelineEvent({ eventType: "stage_automation", title: outcomeDesc, description: desc, clientId: clientId ?? undefined, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
    }

    setInstallConfirmActivity(null);
    setInstallDeal(null);
    refresh();
  };

  const handleCancel = (activity: any) => {
    if (activity.activity_type === "meeting") {
      setOutcomeActivity({ ...activity, _forceCancel: true });
    } else {
      cancelDirect(activity);
    }
  };

  const openDetail = (a: any) => {
    const cfg = ACTIVITY_TYPE_MAP[a.activity_type] ?? DEFAULT_ACTIVITY_CFG;
    setDetailActivity({
      id: a.id,
      activityId: a.id,
      title: a.title,
      date: a.due_date || "",
      time: a.due_time?.slice(0, 5),
      type: a.activity_type,
      color: "#3b82f6",
      description: a.description,
      dealId: a.deal_id,
    });
  };

  const openQuickForm = (type: QuickActivityType) => {
    setQuickFormType(type);
    setQuickFormOpen(true);
  };

  const QUICK_TYPES: QuickActivityType[] = ["call", "meeting", "email", "task"];

  // Empty state – no duplicate buttons, top bar already has them
  if (activities.length === 0 && legacyActivities.length === 0) {
    return (
      <div className="rounded-lg border border-border p-3 space-y-2">
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" /> Następny krok
        </div>
        <p className="text-xs text-muted-foreground">Brak zaplanowanych działań dla tej transakcji.</p>
      </div>
    );
  }

  // Only legacy activities exist — show collapsed section
  if (activities.length === 0 && legacyActivities.length > 0) {
    return (
      <div className="rounded-lg border border-border p-3 space-y-2">
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" /> Następne działania
        </div>
        <p className="text-xs text-muted-foreground">Brak zaplanowanych działań dla tej transakcji.</p>
        <div className="border-t border-border/50 pt-1">
          <button
            onClick={() => setLegacyExpanded(v => !v)}
            className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors w-full py-1"
          >
            {legacyExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            Starsze automaty ({legacyActivities.length})
          </button>
          {legacyExpanded && legacyActivities.map(a => {
            const cfg = ACTIVITY_TYPE_MAP[a.activity_type] ?? DEFAULT_ACTIVITY_CFG;
            const Icon = cfg.icon;
            return (
              <div key={a.id} className="flex items-center gap-2 text-xs py-1 px-2 text-muted-foreground opacity-50">
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{a.title}</span>
                {a.due_date && (
                  <span className="text-[10px] ml-auto shrink-0">
                    {new Date(a.due_date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border p-3 space-y-1">
      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
        <Clock className="h-3.5 w-3.5" /> Następne działania
      </div>
      {activities.map(a => {
        const cfg = ACTIVITY_TYPE_MAP[a.activity_type] ?? DEFAULT_ACTIVITY_CFG;
        const Icon = cfg.icon;
        const isOverdue = a.due_date && a.due_date < todayKey;
        const isDone = a.status === "done";
        const isCanceled = a.status === "canceled";
        const outcomeLabel = getOutcomeLabel(a.outcome);
        const isChecklist = isChecklistActivity(a);
        const isInstallConfirm = isInstallConfirmActivity(a);
        const progress = checklistProgress[a.id];

        return (
          <div
            key={a.id}
            className={cn(
              "flex items-start gap-2 text-sm py-2 px-2 rounded-md hover:bg-muted/50 transition-colors",
              isOverdue && "bg-destructive/5",
              isDone && "opacity-60",
              isCanceled && "opacity-40"
            )}
          >
            {!isCanceled && !isChecklist && (
              <Checkbox
                checked={isDone}
                className="mt-0.5"
                onCheckedChange={(c) => handleCheckbox(a, !!c)}
              />
            )}
            {!isCanceled && isChecklist && (
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5 shrink-0 mt-0.5"
                onClick={() => setChecklistActivity(a)}
                title="Otwórz checklistę"
              >
                <ClipboardCheck className="h-3.5 w-3.5 text-emerald-600" />
              </Button>
            )}
            {isCanceled && (
              <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={() => reopenActivity(a)}>
                <RotateCcw className="h-3 w-3" />
              </Button>
            )}

            <Icon className={cn("h-3.5 w-3.5 shrink-0 mt-0.5", cfg.color)} />

            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => isInstallConfirm ? openInstallConfirmModal(a) : isChecklist ? setChecklistActivity(a) : openDetail(a)}>
              <span className={cn("font-medium truncate block hover:text-primary transition-colors", isCanceled && "line-through text-muted-foreground")}>
                {a.title}
                {a.goal_id && goalLabels[a.goal_id] && (
                  <span className="text-[10px] font-normal text-muted-foreground ml-1.5">• {goalLabels[a.goal_id]}</span>
                )}
              </span>
              {isChecklist && progress && (
                <p className="text-xs text-emerald-600 mt-0.5">
                  {progress.done}/{progress.total} wymaganych
                </p>
              )}
              {outcomeLabel && !isChecklist && (
                <p className="text-xs text-muted-foreground italic mt-0.5">
                  {outcomeLabel}{a.outcome_note ? ` · ${a.outcome_note}` : ""}
                </p>
              )}
            </div>

            {a.priority && a.priority !== "medium" && (
              <span className={cn("h-2 w-2 rounded-full shrink-0", getPriorityConfig(a.priority).dotClass)} title={getPriorityConfig(a.priority).label} />
            )}

            {a.assigned_to && profiles[a.assigned_to] && (
              <span className="text-[10px] text-muted-foreground truncate max-w-[80px]">{profiles[a.assigned_to]}</span>
            )}

            {a.status === "open" && (
              <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => handleCancel(a)}>
                <XCircle className="h-3 w-3" />
              </Button>
            )}

            {a.due_date && (
              <span className={cn("text-xs whitespace-nowrap", isOverdue ? "text-destructive font-medium" : "text-muted-foreground")}>
                {new Date(a.due_date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                {a.due_time && ` ${a.due_time.slice(0, 5)}`}
              </span>
            )}
            {isDone && a.completed_at && (
              <span className="text-[10px] text-success whitespace-nowrap" title="Data realizacji">
                ✓ {new Date(a.completed_at).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
              </span>
            )}

            {isOverdue && <Badge variant="destructive" className="text-[9px] h-4 px-1">zaległe</Badge>}
          </div>
        );
      })}

      {/* Legacy auto-tasks collapsible section */}
      {legacyActivities.length > 0 && (
        <div className="border-t border-border/50 pt-1 mt-1">
          <button
            onClick={() => setLegacyExpanded(v => !v)}
            className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors w-full py-1"
          >
            {legacyExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            Starsze automaty ({legacyActivities.length})
          </button>
          {legacyExpanded && legacyActivities.map(a => {
            const cfg = ACTIVITY_TYPE_MAP[a.activity_type] ?? DEFAULT_ACTIVITY_CFG;
            const Icon = cfg.icon;
            return (
              <div key={a.id} className="flex items-center gap-2 text-xs py-1 px-2 text-muted-foreground opacity-50">
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{a.title}</span>
                {a.due_date && (
                  <span className="text-[10px] ml-auto shrink-0">
                    {new Date(a.due_date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {outcomeActivity && (
        <OutcomeModal
          open={!!outcomeActivity}
          onOpenChange={(v) => { if (!v) setOutcomeActivity(null); }}
          activityType={outcomeActivity.activity_type}
          currentDueDate={outcomeActivity.due_date}
          currentDueTime={outcomeActivity.due_time}
          onConfirm={(result) => { applyOutcome(outcomeActivity, result); setOutcomeActivity(null); }}
          stageSortOrder={stageSortOrder}
        />
      )}

      {detailActivity && (
        <ActivityDetailDialog
          event={detailActivity}
          open={!!detailActivity}
          onOpenChange={(v) => { if (!v) setDetailActivity(null); }}
          onActionComplete={refresh}
        />
      )}

      {wrongNumberAction && (
        <WrongNumberDecisionModal
          open={!!wrongNumberAction}
          onOpenChange={(v) => { if (!v) setWrongNumberAction(null); }}
          dealId={wrongNumberAction.dealId}
          clientId={wrongNumberAction.clientId}
          onComplete={refresh}
        />
      )}

      {measurementOfferAction && (
        <MeasurementOfferModal
          open={!!measurementOfferAction}
          onClose={() => setMeasurementOfferAction(null)}
          onConfirm={async (createOffer) => {
            if (createOffer && measurementOfferAction.dealId) {
              const { addBusinessDays, toLocalDateStr } = await import("@/utils/datePresets");
              const offerDate = toLocalDateStr(addBusinessDays(new Date(), 2));
              
              // Check current stage
              const { data: deal } = await supabase.from("deals").select("id, pipeline_id, pipeline_stage_id").eq("id", measurementOfferAction.dealId).single();
              if (deal?.pipeline_id) {
                const { data: stages } = await supabase.from("pipeline_stages").select("id, name, sort_order").eq("pipeline_id", deal.pipeline_id).order("sort_order");
                const currentStage = (stages ?? []).find(s => s.id === deal.pipeline_stage_id);
                const offerStage = (stages ?? []).find(s => s.sort_order === 5);
                // Move to "Oferta do przygotowania" only if before that stage
                if (offerStage && currentStage && currentStage.sort_order < offerStage.sort_order) {
                  await supabase.from("deals").update({ pipeline_stage_id: offerStage.id } as any).eq("id", deal.id);
                  await logDealEvent({ dealId: deal.id, clientId: measurementOfferAction.clientId ?? undefined, eventType: "stage_changed" as any, description: `Pomiar dodatkowy → ${offerStage.name}`, userId: user?.id, metadata: { trigger: "pomiar_dodatkowy", auto: true } });
                  await logTimelineEvent({ eventType: "deal_stage_changed", title: `Automatyczna zmiana etapu: ${offerStage.name}`, description: `Po pomiarze dodatkowym`, clientId: measurementOfferAction.clientId, dealId: deal.id, entityType: "deal", entityId: deal.id, userId: user?.id });
                }
              }

              await supabase.from("activities").insert({
                title: "Przygotuj ofertę (uzupełnienie)",
                activity_type: "task" as any,
                due_date: offerDate,
                due_time: "09:00",
                priority: "medium",
                client_id: measurementOfferAction.clientId || null,
                deal_id: measurementOfferAction.dealId,
                created_by: user?.id,
                status: "open",
                scope: "company",
                assignee_type: "group",
                assignee_group_id: "e86f9691-64ea-483e-bad6-bae068e48109",
                metadata: { task_kind: "OFFER_PREP", task_kind_label: "Przygotuj ofertę (uzupełnienie)", auto_from: "pomiar_dodatkowy" },
              } as any);

              await logTimelineEvent({ eventType: "activity_created", title: "Zadanie: Przygotuj ofertę (uzupełnienie)", description: `Po pomiarze dodatkowym, termin: ${offerDate} 09:00`, clientId: measurementOfferAction.clientId, dealId: measurementOfferAction.dealId, entityType: "activity", userId: user?.id });
            }
            setMeasurementOfferAction(null);
            refresh();
          }}
        />
      )}

      {emailOutcomeActivity && (
        <EmailOutcomeModal
          open={!!emailOutcomeActivity}
          onOpenChange={(v) => { if (!v) setEmailOutcomeActivity(null); }}
          onConfirm={(result) => {
            applyEmailOutcome(emailOutcomeActivity, result);
            setEmailOutcomeActivity(null);
          }}
        />
      )}

      {checklistActivity && (
        <ChecklistTaskModal
          open={!!checklistActivity}
          onOpenChange={(v) => { if (!v) setChecklistActivity(null); }}
          activityId={checklistActivity.id}
          dealId={checklistActivity.deal_id}
          clientId={checklistActivity.client_id}
          onComplete={refresh}
        />
      )}

      {installConfirmActivity && installDeal && (
        <InstallConfirmTaskModal
          open={!!installConfirmActivity}
          onClose={() => { setInstallConfirmActivity(null); setInstallDeal(null); }}
          initialFrom={installDeal.from}
          initialTo={installDeal.to}
          onConfirm={handleInstallConfirmResult}
        />
      )}
    </div>
  );
}
