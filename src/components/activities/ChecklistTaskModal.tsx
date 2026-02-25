import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { ClipboardCheck, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { addDays, format } from "date-fns";

const ITEM_STATUSES = [
  { value: "missing", label: "Brak", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" },
  { value: "requested", label: "Poproszono", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400" },
  { value: "received", label: "Otrzymano", color: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" },
  { value: "verified", label: "Zweryfikowano", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400" },
  { value: "not_applicable", label: "Nie dotyczy", color: "bg-muted text-muted-foreground" },
];

const QUICK_TERMS = [
  { label: "+1d 10:00", days: 1, time: "10:00" },
  { label: "+3d 10:00", days: 3, time: "10:00" },
  { label: "jutro 10:00", days: 1, time: "10:00" },
  { label: "za 2 dni 10:00", days: 2, time: "10:00" },
];

interface RunItem {
  id: string;
  item_id: string;
  label: string;
  is_required: boolean;
  status: string;
  note: string | null;
  sort_order: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activityId: string;
  dealId?: string | null;
  clientId?: string | null;
  onComplete?: () => void;
}

export default function ChecklistTaskModal({ open, onOpenChange, activityId, dealId, clientId, onComplete }: Props) {
  const { user } = useAuth();
  const [runId, setRunId] = useState<string | null>(null);
  const [items, setItems] = useState<RunItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [templateName, setTemplateName] = useState("");

  // Follow-up state per item
  const [followUpItemId, setFollowUpItemId] = useState<string | null>(null);
  const [followUpType, setFollowUpType] = useState<"call" | "email">("call");
  const [followUpDate, setFollowUpDate] = useState("");
  const [followUpTime, setFollowUpTime] = useState("10:00");

  const loadRun = async () => {
    setLoading(true);
    // Find checklist_run linked to this activity
    const { data: run } = await supabase
      .from("checklist_runs")
      .select("id, template_id, status")
      .eq("activity_id", activityId)
      .maybeSingle();

    if (!run) { setLoading(false); return; }
    setRunId(run.id);

    // Get template name
    const { data: tpl } = await supabase.from("checklist_templates").select("name").eq("id", run.template_id).maybeSingle();
    setTemplateName(tpl?.name || "Checklista");

    // Get items
    const { data: runItems } = await supabase
      .from("checklist_run_items")
      .select("*")
      .eq("run_id", run.id)
      .order("sort_order");
    setItems((runItems as any[]) ?? []);
    setLoading(false);
  };

  useEffect(() => { if (open && activityId) loadRun(); }, [open, activityId]);

  const updateItemStatus = async (itemId: string, newStatus: string) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    await supabase.from("checklist_run_items").update({
      status: newStatus,
      updated_at: new Date().toISOString(),
      updated_by: user?.id || null,
    } as any).eq("id", itemId);

    // Log to timeline
    const statusLabel = ITEM_STATUSES.find(s => s.value === newStatus)?.label || newStatus;
    await logTimelineEvent({
      eventType: "checklist_item_update",
      title: `Checklista: ${item.label} → ${statusLabel}`,
      clientId: clientId || null,
      dealId: dealId || null,
      entityType: "activity",
      entityId: activityId,
      userId: user?.id,
      metadata: { item_label: item.label, old_status: item.status, new_status: newStatus },
    });

    // Show follow-up option if "requested"
    if (newStatus === "requested") {
      setFollowUpItemId(itemId);
    }

    // Reload items
    const { data: runItems } = await supabase
      .from("checklist_run_items")
      .select("*")
      .eq("run_id", runId!)
      .order("sort_order");
    const updatedItems = (runItems as any[]) ?? [];
    setItems(updatedItems);

  };

  const isItemDone = (status: string) => status === "received" || status === "verified" || status === "not_applicable";

  const allRequiredDone = items.length > 0 && items
    .filter(i => i.is_required)
    .every(i => isItemDone(i.status));

  const handleFinishChecklist = async () => {
    if (!allRequiredDone || !runId) return;

    await supabase.from("checklist_runs").update({
      status: "done",
      completed_at: new Date().toISOString(),
    } as any).eq("id", runId);

    await supabase.from("activities").update({
      status: "done",
      is_done: true,
      completed_at: new Date().toISOString(),
    } as any).eq("id", activityId);

    // Also mark deal_checklists as completed so checkStageBlock won't block
    if (dealId) {
      await supabase.from("deal_checklists").update({
        status: "completed",
        completed_at: new Date().toISOString(),
      }).eq("deal_id", dealId).eq("status", "pending");
    }

    await logTimelineEvent({
      eventType: "checklist_completed",
      title: `Checklista zakończona: ${templateName}`,
      clientId: clientId || null,
      dealId: dealId || null,
      entityType: "activity",
      entityId: activityId,
      userId: user?.id,
    });

    toast({ title: "Checklista zakończona! ✓" });
    onComplete?.();
    onOpenChange(false);
  };

  const updateItemNote = async (itemId: string, note: string) => {
    await supabase.from("checklist_run_items").update({ note: note || null } as any).eq("id", itemId);
    setItems(prev => prev.map(i => i.id === itemId ? { ...i, note } : i));
  };

  const createFollowUp = async () => {
    if (!followUpDate || !followUpItemId) return;
    const item = items.find(i => i.id === followUpItemId);

    await supabase.from("activities").insert({
      title: `Follow-up: ${item?.label || "Dokument"}`,
      activity_type: followUpType as any,
      due_date: followUpDate,
      due_time: followUpTime,
      status: "open",
      deal_id: dealId || null,
      client_id: clientId || null,
      created_by: user?.id,
      assignee_type: "user",
      assigned_to: user?.id,
      assignee_user_id: user?.id,
      description: `Follow-up do checklisty: ${item?.label}`,
    });

    toast({ title: "Zaplanowano follow-up" });
    setFollowUpItemId(null);
    setFollowUpDate("");
    setFollowUpTime("10:00");
  };

  const requiredCount = items.filter(i => i.is_required).length;
  const doneCount = items.filter(i => i.is_required && isItemDone(i.status)).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            {templateName}
          </DialogTitle>
          <DialogDescription>
            Postęp: {doneCount}/{requiredCount} wymaganych pozycji
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Ładowanie...</div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Brak pozycji checklisty</div>
        ) : (
          <div className="space-y-3">
            {items.map(item => {
              const statusCfg = ITEM_STATUSES.find(s => s.value === item.status) || ITEM_STATUSES[2];
              return (
                <div key={item.id} className="border border-border rounded-lg p-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium">{item.label}</span>
                        {item.is_required && <span className="text-[10px] text-destructive font-medium">*</span>}
                      </div>
                    </div>
                    <Badge className={cn("text-[10px] shrink-0", statusCfg.color)}>
                      {statusCfg.label}
                    </Badge>
                  </div>

                  {/* Status selector */}
                  <div className="flex flex-wrap gap-1">
                    {ITEM_STATUSES.map(st => (
                      <Button
                        key={st.value}
                        variant={item.status === st.value ? "default" : "outline"}
                        size="sm"
                        className="text-[10px] h-6 px-2"
                        onClick={() => updateItemStatus(item.id, st.value)}
                      >
                        {st.label}
                      </Button>
                    ))}
                  </div>

                  {/* Note */}
                  <Textarea
                    value={item.note || ""}
                    onChange={e => updateItemNote(item.id, e.target.value)}
                    placeholder="Notatka (opcjonalnie)..."
                    className="min-h-[40px] text-xs"
                  />

                  {/* Follow-up for "requested" items */}
                  {followUpItemId === item.id && item.status === "requested" && (
                    <div className="border-t border-border pt-2 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-primary">
                        <Bell className="h-3.5 w-3.5" /> Ustaw follow-up
                      </div>
                      <div className="flex gap-1.5">
                        <Button
                          variant={followUpType === "call" ? "default" : "outline"}
                          size="sm" className="text-[10px] h-6"
                          onClick={() => setFollowUpType("call")}
                        >Telefon</Button>
                        <Button
                          variant={followUpType === "email" ? "default" : "outline"}
                          size="sm" className="text-[10px] h-6"
                          onClick={() => setFollowUpType("email")}
                        >E-mail</Button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {QUICK_TERMS.map(qt => (
                          <Button
                            key={qt.label}
                            variant="outline"
                            size="sm"
                            className="text-[10px] h-6"
                            onClick={() => {
                              setFollowUpDate(format(addDays(new Date(), qt.days), "yyyy-MM-dd"));
                              setFollowUpTime(qt.time);
                            }}
                          >{qt.label}</Button>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Input type="date" value={followUpDate} onChange={e => setFollowUpDate(e.target.value)} className="text-xs" />
                        <Input type="time" value={followUpTime} onChange={e => setFollowUpTime(e.target.value)} className="text-xs w-24" />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" className="text-xs" onClick={createFollowUp} disabled={!followUpDate}>Zapisz follow-up</Button>
                        <Button size="sm" variant="outline" className="text-xs" onClick={() => setFollowUpItemId(null)}>Anuluj</Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Finish checklist button */}
        {items.length > 0 && !loading && (
          <div className="pt-2 border-t border-border">
            <Button
              className="w-full"
              disabled={!allRequiredDone}
              onClick={handleFinishChecklist}
            >
              {allRequiredDone ? "✓ Zakończ checklistę" : `Ukończ wymagane pozycje (${doneCount}/${requiredCount})`}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
