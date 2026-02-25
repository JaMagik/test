import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { XCircle, RotateCcw, ChevronDown, ChevronUp, Hand, ArrowRight, ClipboardCheck } from "lucide-react";
import { getPriorityConfig } from "@/utils/priorityConfig";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { ACTIVITY_TYPE_MAP, DEFAULT_ACTIVITY_CFG } from "@/utils/activityConfig";
import { OutcomeModal, getOutcomeLabel } from "@/components/activities/OutcomeModal";
import { useActivityActions, type PostOutcomeAction } from "@/hooks/useActivityActions";
import { ActivityDetailDialog, type ActivityCalendarEvent } from "@/components/activities/ActivityDetailDialog";
import WrongNumberDecisionModal from "@/components/activities/WrongNumberDecisionModal";
import MeasurementOfferModal from "@/components/activities/MeasurementOfferModal";
import EmailOutcomeModal, { type EmailOutcomeResult } from "@/components/activities/EmailOutcomeModal";
import ChecklistTaskModal from "@/components/activities/ChecklistTaskModal";
import TaskOutcomeModal, { type TaskOutcomeResult } from "@/components/activities/TaskOutcomeModal";
import OfferFollowUpModal, { type OfferFollowUpChoice } from "@/components/activities/OfferFollowUpModal";
import { toLocalDateStr, addLocalDays } from "@/utils/datePresets";
import { logTimelineEvent } from "@/utils/timelineLogger";

interface Props {
  dealId: string;
  clientId?: string | null;
  onActivityChanged?: () => void;
  stageSortOrder?: number | null;
}

type FilterMode = "open" | "all" | "done";

const CANCELED_BY_LABELS: Record<string, string> = {
  client: "Klient", company: "Firma", other: "Inne"
};

export default function DealActivitiesTab({ dealId, clientId, onActivityChanged, stageSortOrder }: Props) {
  const { user } = useAuth();
  const [activities, setActivities] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [filter, setFilter] = useState<FilterMode>("open");
  const [outcomeActivity, setOutcomeActivity] = useState<any | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [transferActivity, setTransferActivity] = useState<any | null>(null);
  const [transferType, setTransferType] = useState<"user" | "group">("user");
  const [transferTarget, setTransferTarget] = useState("");
  const [wrongNumberAction, setWrongNumberAction] = useState<PostOutcomeAction | null>(null);
  const [measurementOfferAction, setMeasurementOfferAction] = useState<PostOutcomeAction | null>(null);
  const [emailOutcomeActivity, setEmailOutcomeActivity] = useState<any | null>(null);
  const [checklistActivity, setChecklistActivity] = useState<any | null>(null);
  const [taskOutcomeActivity, setTaskOutcomeActivity] = useState<any | null>(null);
  const [checklistProgress, setChecklistProgress] = useState<Record<string, { done: number; total: number }>>({});
  const [detailActivity, setDetailActivity] = useState<ActivityCalendarEvent | null>(null);
  const [offerFollowUpActivity, setOfferFollowUpActivity] = useState<any | null>(null);
  const todayKey = new Date().toISOString().split("T")[0];

  const load = async () => {
    let query = supabase
      .from("activities")
      .select("id, title, activity_type, due_date, due_time, priority, status, assigned_to, description, outcome, outcome_note, canceled_reason, canceled_note, canceled_by, reschedule_reason, reschedule_note, client_id, deal_id, scope, created_by, assignee_type, assignee_group_id, claimed_by_user_id, claimed_at, metadata, completed_at, goal_id")
      .eq("deal_id", dealId)
      .not("activity_type", "in", '("status_change","file_upload","system")')
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("due_time", { ascending: true, nullsFirst: false });

    if (filter === "open") query = query.eq("status", "open");
    else if (filter === "done") query = query.in("status", ["done", "canceled"]);

    const { data } = await query;
    setActivities(data ?? []);

    // Load checklist progress
    const checklistActivities = (data ?? []).filter(isChecklistActivity);
    if (checklistActivities.length > 0) {
      const actIds = checklistActivities.map((a: any) => a.id);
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
      } else {
        setChecklistProgress({});
      }
    } else {
      setChecklistProgress({});
    }

    const userIds = [...new Set((data ?? []).map((a: any) => a.assigned_to).filter(Boolean))];
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name; });
      setProfiles(map);
    }

    const { data: grps } = await supabase.from("user_groups").select("id, name").eq("is_active", true).order("sort_order");
    setGroups((grps as any[]) ?? []);
  };

  const refresh = () => { load(); onActivityChanged?.(); };
  const handlePostAction = (action: PostOutcomeAction) => {
    if (action.type === "wrong_number_decision") setWrongNumberAction(action);
    if (action.type === "measurement_offer_prompt") setMeasurementOfferAction(action);
  };
  const { reopenActivity, markDoneDirect, cancelDirect, applyOutcome, applyEmailOutcome } = useActivityActions(refresh, handlePostAction);

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  useEffect(() => { load(); }, [dealId, filter]);

  const isChecklistActivity = (a: any) =>
    a.activity_type === "checklist_task" ||
    a.metadata?.template_checklist_id ||
    /^checklist/i.test(a.title || "");

  const handleCheckbox = (activity: any, checked: boolean) => {
    if (!checked) { reopenActivity(activity); return; }
    if (isChecklistActivity(activity)) {
      setChecklistActivity(activity);
      return;
    }
    if (activity.activity_type === "call" || activity.activity_type === "meeting") {
      setOutcomeActivity(activity);
    } else if (activity.activity_type === "email") {
      setEmailOutcomeActivity(activity);
    } else if (activity.activity_type === "task") {
      setTaskOutcomeActivity(activity);
    } else {
      markDoneDirect(activity, "completed");
    }
  };

  const handleCancel = (activity: any) => {
    if (activity.activity_type === "meeting") {
      setOutcomeActivity({ ...activity, _forceCancel: true });
    } else {
      cancelDirect(activity);
    }
  };

  const handleClaim = async (activityId: string) => {
    if (!user) return;
    await supabase.from("activities").update({
      claimed_by_user_id: user.id,
      claimed_at: new Date().toISOString(),
      assigned_to: user.id,
    } as any).eq("id", activityId);
    toast({ title: "Przejęto działanie" });
    refresh();
  };

  const handleTransfer = async () => {
    if (!transferActivity || !transferTarget) return;
    const updateData: any = {
      assignee_type: transferType,
      assigned_to: transferType === "user" ? transferTarget : null,
      assignee_user_id: transferType === "user" ? transferTarget : null,
      assignee_group_id: transferType === "group" ? transferTarget : null,
      claimed_by_user_id: null,
      claimed_at: null,
    };
    await supabase.from("activities").update(updateData).eq("id", transferActivity.id);
    toast({ title: "Przekazano działanie" });
    setTransferActivity(null);
    setTransferTarget("");
    refresh();
  };

  return (
    <TooltipProvider delayDuration={200}>
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1">
          {(["open", "all", "done"] as FilterMode[]).map(f => (
            <Button
              key={f}
              variant={filter === f ? "default" : "outline"}
              size="sm"
              className="text-xs h-7"
              onClick={() => setFilter(f)}
            >
              {f === "open" ? "Otwarte" : f === "all" ? "Wszystkie" : "Zamknięte"}
            </Button>
          ))}
        </div>
      </div>

      {activities.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-6">Brak działań</p>
      )}

      <div className="space-y-1">
        {activities.map(a => {
          const cfg = ACTIVITY_TYPE_MAP[a.activity_type] ?? DEFAULT_ACTIVITY_CFG;
          const Icon = cfg.icon;
          const isOverdue = a.status === "open" && a.due_date && a.due_date < todayKey;
          const isDone = a.status === "done";
          const isCanceled = a.status === "canceled";
          const outcomeLabel = getOutcomeLabel(a.outcome);
          const isExpanded = expandedIds.has(a.id);
          const hasDetails = !!(a.outcome || a.outcome_note || a.canceled_reason || a.canceled_note || a.canceled_by || a.reschedule_reason || a.reschedule_note || a.description);

          const openDetail = () => {
            if (isChecklistActivity(a)) {
              setChecklistActivity(a);
              return;
            }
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

          return (
            <div
              key={a.id}
              className={cn(
                "flex flex-col gap-0 text-sm py-2 px-2 rounded-md hover:bg-muted/50 transition-colors cursor-pointer",
                isOverdue && "bg-destructive/5",
                isDone && "opacity-60",
                isCanceled && "opacity-40",
              )}
              onClick={openDetail}
            >
              <div className="flex items-center gap-2">
                {/* Checkbox: open <-> done (for non-checklist activities) */}
                {!isCanceled && !isChecklistActivity(a) && (
                  <Checkbox
                    checked={isDone}
                    className="shrink-0"
                    onCheckedChange={(c) => handleCheckbox(a, !!c)}
                    onClick={(e) => e.stopPropagation()}
                  />
                )}
                {!isCanceled && isChecklistActivity(a) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 shrink-0"
                    onClick={(e) => { e.stopPropagation(); setChecklistActivity(a); }}
                    title="Otwórz checklistę"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5 text-emerald-600" />
                  </Button>
                )}
                {isCanceled && (
                  <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={(e) => { e.stopPropagation(); reopenActivity(a); }}>
                    <RotateCcw className="h-3 w-3" />
                  </Button>
                )}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <span><Icon className={cn("h-3.5 w-3.5 shrink-0", cfg.color)} /></span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs">{cfg.label}</TooltipContent>
                </Tooltip>

                <div className="flex-1 min-w-0">
                  <span className={cn("font-medium truncate block", isCanceled && "line-through text-muted-foreground")}>{a.title}</span>
                  {isChecklistActivity(a) && checklistProgress[a.id] && (
                    <p className="text-xs text-emerald-600 mt-0.5">
                      {checklistProgress[a.id].done}/{checklistProgress[a.id].total} wymaganych
                    </p>
                  )}
                </div>

                {a.priority && a.priority !== "medium" && (
                  <span className={cn("h-2 w-2 rounded-full shrink-0", getPriorityConfig(a.priority).dotClass)} title={getPriorityConfig(a.priority).label} />
                )}

                {/* Claim button for group/company tasks */}
                {a.status === "open" && (a.assignee_type === "group" || a.assignee_type === "company") && !a.claimed_by_user_id && (
                  <Button variant="outline" size="sm" className="h-5 text-[10px] px-1.5 gap-0.5 shrink-0" onClick={(e) => { e.stopPropagation(); handleClaim(a.id); }}>
                    <Hand className="h-2.5 w-2.5" /> Przejmij
                  </Button>
                )}

                {/* Transfer button */}
                {a.status === "open" && (
                  <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 text-muted-foreground" title="Przekaż" onClick={(e) => { e.stopPropagation(); setTransferActivity(a); setTransferType("user"); setTransferTarget(""); }}>
                    <ArrowRight className="h-3 w-3" />
                  </Button>
                )}

                {a.assigned_to && profiles[a.assigned_to] && (
                  <span className="text-[10px] text-muted-foreground truncate max-w-[80px]">{profiles[a.assigned_to]}</span>
                )}
                {a.assignee_type === "group" && !a.claimed_by_user_id && (
                  <Badge variant="outline" className="text-[9px] shrink-0">{groups.find(g => g.id === a.assignee_group_id)?.name || "Grupa"}</Badge>
                )}

                {a.status === "open" && (
                  <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); handleCancel(a); }}>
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
                    {` ${new Date(a.completed_at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}`}
                  </span>
                )}

                {isOverdue && <Tooltip><TooltipTrigger asChild><span><Badge variant="destructive" className="text-[9px] h-4 px-1">zaległe</Badge></span></TooltipTrigger><TooltipContent side="top" className="text-xs">Termin minął</TooltipContent></Tooltip>}
                {isDone && <Tooltip><TooltipTrigger asChild><span><Badge variant="secondary" className="text-[9px] h-4 px-1 bg-success/10 text-success">✓ Wykonane</Badge></span></TooltipTrigger><TooltipContent side="top" className="text-xs">Działanie zakończone</TooltipContent></Tooltip>}
                {isCanceled && <Tooltip><TooltipTrigger asChild><span><Badge variant="outline" className="text-[9px] h-4 px-1">Anulowane</Badge></span></TooltipTrigger><TooltipContent side="top" className="text-xs">Działanie anulowane</TooltipContent></Tooltip>}
              </div>

              {/* Checklist: "Szczegóły" link */}
              {isChecklistActivity(a) && !isCanceled && (
                <button
                  className="text-[11px] text-primary hover:underline flex items-center gap-0.5 ml-7 mt-0.5"
                  onClick={(e) => { e.stopPropagation(); setChecklistActivity(a); }}
                >
                  <ClipboardCheck className="h-3 w-3" />
                  Szczegóły checklisty
                </button>
              )}

              {/* Expandable rich details */}
              {hasDetails && (
                <Collapsible open={isExpanded} onOpenChange={() => toggleExpand(a.id)}>
                  <CollapsibleTrigger asChild>
                    <button className="text-[11px] text-primary hover:underline flex items-center gap-0.5 ml-7 mt-0.5" onClick={(e) => e.stopPropagation()}>
                      {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      {isExpanded ? "Zwiń" : "Szczegóły"}
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="ml-7 mt-1.5 space-y-1 text-[11px] pl-2 border-l-2 border-border">
                      {outcomeLabel && (
                        <div className="flex gap-1.5">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Wynik:</span>
                          <span className={cn("font-medium", isDone ? "text-success" : "text-muted-foreground")}>{outcomeLabel}</span>
                        </div>
                      )}
                      {a.outcome_note && (
                        <div className="flex gap-1.5 text-muted-foreground">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Notatka:</span>
                          <span className="italic">{a.outcome_note}</span>
                        </div>
                      )}
                      {a.canceled_by && (
                        <div className="flex gap-1.5">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Anulował:</span>
                          <span className="text-destructive/80">{CANCELED_BY_LABELS[a.canceled_by] ?? a.canceled_by}</span>
                        </div>
                      )}
                      {a.canceled_reason && (
                        <div className="flex gap-1.5 text-muted-foreground">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Powód:</span>
                          <span>{a.canceled_reason}</span>
                        </div>
                      )}
                      {a.canceled_note && (
                        <div className="flex gap-1.5 text-muted-foreground">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Notatka:</span>
                          <span className="italic">{a.canceled_note}</span>
                        </div>
                      )}
                      {a.reschedule_reason && (
                        <div className="flex gap-1.5 text-muted-foreground">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Przełożono:</span>
                          <span>{a.reschedule_reason}</span>
                        </div>
                      )}
                      {a.reschedule_note && (
                        <div className="flex gap-1.5 text-muted-foreground">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Notatka:</span>
                          <span className="italic">{a.reschedule_note}</span>
                        </div>
                      )}
                      {a.description && !a.outcome && !a.canceled_reason && (
                        <div className="flex gap-1.5 text-muted-foreground">
                          <span className="font-medium text-foreground/70 w-20 shrink-0">Opis:</span>
                          <span className="whitespace-pre-line">{a.description}</span>
                        </div>
                      )}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              )}
            </div>
          );
        })}
      </div>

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

      {/* Transfer dialog */}
      <Dialog open={!!transferActivity} onOpenChange={(o) => { if (!o) setTransferActivity(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Przekaż działanie</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-1">
              <Button variant={transferType === "user" ? "default" : "outline"} size="sm" className="text-xs" onClick={() => { setTransferType("user"); setTransferTarget(""); }}>Użytkownik</Button>
              <Button variant={transferType === "group" ? "default" : "outline"} size="sm" className="text-xs" onClick={() => { setTransferType("group"); setTransferTarget(""); }}>Grupa</Button>
            </div>
            <Select value={transferTarget} onValueChange={setTransferTarget}>
              <SelectTrigger><SelectValue placeholder={transferType === "user" ? "Wybierz osobę" : "Wybierz grupę"} /></SelectTrigger>
              <SelectContent>
                {transferType === "user"
                  ? Object.entries(profiles).map(([uid, name]) => <SelectItem key={uid} value={uid}>{name}</SelectItem>)
                  : groups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)
                }
              </SelectContent>
            </Select>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setTransferActivity(null)}>Anuluj</Button>
              <Button onClick={handleTransfer} disabled={!transferTarget}>Przekaż</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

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
              
              const { data: deal } = await supabase.from("deals").select("id, pipeline_id, pipeline_stage_id").eq("id", measurementOfferAction.dealId).single();
              if (deal?.pipeline_id) {
                const { data: stages } = await supabase.from("pipeline_stages").select("id, name, sort_order").eq("pipeline_id", deal.pipeline_id).order("sort_order");
                const currentStage = (stages ?? []).find(s => s.id === deal.pipeline_stage_id);
                const offerStage = (stages ?? []).find(s => s.sort_order === 5);
                if (offerStage && currentStage && currentStage.sort_order < offerStage.sort_order) {
                  await supabase.from("deals").update({ pipeline_stage_id: offerStage.id } as any).eq("id", deal.id);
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
          dealId={dealId}
          clientId={clientId}
          onComplete={refresh}
        />
      )}

      {taskOutcomeActivity && (
        <TaskOutcomeModal
          open={!!taskOutcomeActivity}
          onOpenChange={(v) => { if (!v) setTaskOutcomeActivity(null); }}
          activityTitle={taskOutcomeActivity.title}
          onConfirm={async (result: TaskOutcomeResult) => {
            const a = taskOutcomeActivity;
            if (result.outcome === "completed" || result.outcome === "not_applicable") {
              await applyOutcome(a, {
                outcome: result.outcome,
                outcome_note: result.note,
                status: "done",
              });
              // Trigger offer follow-up modal for "Przygotowanie oferty" tasks
              const isOfferPrep = result.outcome === "completed" &&
                (a.title?.includes("Przygotuj ofertę") || a.title?.includes("Przygotowanie oferty") ||
                 a.metadata?.task_kind === "OFFER_PREP");
              if (isOfferPrep) {
                setOfferFollowUpActivity(a);
              }
            } else if (result.outcome === "rescheduled") {
              await applyOutcome(a, {
                outcome: "rescheduled",
                outcome_note: result.note,
                status: "open",
                newDueDate: result.newDueDate,
                newDueTime: result.newDueTime,
              });
            } else if (result.outcome === "canceled") {
              await applyOutcome(a, {
                outcome: "canceled",
                outcome_note: result.note,
                canceled_reason: result.cancelReason,
                status: "canceled",
              });
            }
            setTaskOutcomeActivity(null);
          }}
        />
      )}

      {offerFollowUpActivity && (
        <OfferFollowUpModal
          open={!!offerFollowUpActivity}
          onOpenChange={(v) => { if (!v) setOfferFollowUpActivity(null); }}
          onConfirm={async (choice: OfferFollowUpChoice) => {
            const a = offerFollowUpActivity;
            setOfferFollowUpActivity(null);
            if (choice === "skip") return;

            const isPhone = choice === "phone";
            const followUpTitle = isPhone ? "Telefon: Follow-up po ofercie" : "E-mail: Follow-up po ofercie";
            const activityType = isPhone ? "call" : "email";
            const now = new Date();
            const dueDate = toLocalDateStr(addLocalDays(now, isPhone ? 7 : 3));
            const dueTime = isPhone ? "09:00" : "10:00";

            // Anti-duplication: search for existing open follow-up with FOLLOWUP_OFFER tag
            const { data: existing } = await supabase
              .from("activities")
              .select("id, title, activity_type, due_date, due_time, metadata")
              .eq("deal_id", dealId)
              .eq("status", "open")
              .in("activity_type", ["call", "email"]);

            const match = (existing ?? []).find((e: any) => {
              const hasTag = e.metadata?.followup_context === "FOLLOWUP_OFFER";
              const hasTitle = (e.title || "").includes("Follow-up po ofercie");
              const isFuture = e.due_date && e.due_date >= toLocalDateStr(now);
              return (hasTag || hasTitle) && isFuture;
            });

            if (match) {
              // Update existing follow-up
              await supabase.from("activities").update({
                title: followUpTitle,
                due_date: dueDate,
                due_time: dueTime,
                description: `Zaktualizowano przez: Zadanie wykonane – Przygotowanie oferty`,
                metadata: { ...(match.metadata as any || {}), followup_context: "FOLLOWUP_OFFER", updated_from_task: a.id },
              } as any).eq("id", match.id);

              await logTimelineEvent({
                eventType: "activity_updated",
                title: `Zaktualizowano istniejący follow-up po ofercie (bez duplikatu)`,
                description: `${isPhone ? "Telefon" : "E-mail"}, nowy termin: ${dueDate} ${dueTime}`,
                clientId: clientId,
                dealId,
                entityType: "activity",
                entityId: match.id,
                userId: user?.id,
                metadata: { followup_context: "FOLLOWUP_OFFER", source_task: a.id },
              });

              toast({ title: "Follow-up po ofercie już istniał – zaktualizowano termin (bez duplikatu)." });
            } else {
              // Create new follow-up
              await supabase.from("activities").insert({
                title: followUpTitle,
                activity_type: activityType,
                due_date: dueDate,
                due_time: dueTime,
                priority: "medium",
                client_id: clientId,
                deal_id: dealId,
                assigned_to: a.assigned_to,
                created_by: user?.id,
                status: "open",
                scope: a.scope ?? "my",
                description: `Follow-up po wykonaniu zadania: Przygotowanie oferty`,
                metadata: { followup_context: "FOLLOWUP_OFFER", source_task: a.id },
              } as any);

              await logTimelineEvent({
                eventType: "activity_created",
                title: `Zaplanowano follow-up po ofercie: ${isPhone ? "Telefon" : "E-mail"}, termin ${dueDate} ${dueTime} (z zadania Przygotowanie oferty)`,
                description: `${isPhone ? "Telefon" : "E-mail"} na ${dueDate} o ${dueTime}`,
                clientId: clientId,
                dealId,
                entityType: "activity",
                userId: user?.id,
                metadata: { followup_context: "FOLLOWUP_OFFER", source_task: a.id, activity_type: activityType },
              });

              toast({ title: `Zaplanowano ${isPhone ? "telefon" : "e-mail"} follow-up po ofercie` });
            }

            refresh();
          }}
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
    </div>
    </TooltipProvider>
  );
}

