import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Phone, Users, Mail, CheckSquare, User, Building2, ClipboardCheck, Paperclip, ArrowLeft, Target, AlertTriangle } from "lucide-react";
import { PRIORITY_OPTIONS } from "@/utils/priorityConfig";
import { toast } from "@/hooks/use-toast";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { cn } from "@/lib/utils";
import { toLocalDateStr, addLocalDays, isDateTimeInPast } from "@/utils/datePresets";
import { Alert, AlertDescription } from "@/components/ui/alert";

export type QuickActivityType = "call" | "meeting" | "email" | "task";

const TYPE_CONFIG: Record<QuickActivityType, { label: string; icon: typeof Phone; title: string }> = {
  call: { label: "Telefon", icon: Phone, title: "Zaplanuj telefon" },
  meeting: { label: "Spotkanie", icon: Users, title: "Umów spotkanie" },
  email: { label: "E-mail", icon: Mail, title: "Wyślij maila" },
  task: { label: "Zadanie", icon: CheckSquare, title: "Dodaj zadanie" },
};

const GOAL_TYPE_TITLE_PREFIX: Record<string, string> = {
  call: "Telefon",
  email: "E-mail",
  meeting: "Spotkanie",
};

interface GoalDef {
  id: string;
  label: string;
  activity_types: string[];
}

interface TaskTypeDef {
  id: string;
  name: string;
  icon: string;
  behavior: string;
  checklist_template_id: string | null;
  default_due_days: number | null;
  default_time: string | null;
  is_active: boolean;
}

interface UserGroup {
  id: string;
  name: string;
}

interface ActivityQuickFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activityType: QuickActivityType;
  clientId?: string | null;
  dealId?: string | null;
  onCreated?: () => void;
}

const BEHAVIOR_ICONS: Record<string, typeof CheckSquare> = {
  standard: CheckSquare,
  checklist: ClipboardCheck,
  attachment: Paperclip,
};

// ── Hardcoded task kinds (A.2) ─────────────────────────────────────────────────
export type TaskKind = "OFFER_PREP" | "MEASUREMENT_PROCESS" | "INVOICE" | "CHECKLIST" | "CUSTOM";

interface TaskKindDef {
  kind: TaskKind;
  label: string;
  icon: string;
  defaultTitle: string;
  behavior: "standard" | "checklist" | "custom";
}

const TASK_KINDS: TaskKindDef[] = [
  { kind: "OFFER_PREP",          label: "Przygotuj ofertę",  icon: "📝", defaultTitle: "Przygotuj ofertę",  behavior: "standard" },
  { kind: "MEASUREMENT_PROCESS", label: "Opracuj pomiary",   icon: "📐", defaultTitle: "Opracuj pomiary",   behavior: "standard" },
  { kind: "INVOICE",             label: "Wystaw fakturę",    icon: "🧾", defaultTitle: "Wystaw fakturę",    behavior: "standard" },
  { kind: "CHECKLIST",           label: "Checklista",        icon: "✅", defaultTitle: "Checklista",        behavior: "checklist" },
  { kind: "CUSTOM",              label: "Inne (własne)",     icon: "✏️", defaultTitle: "",                  behavior: "custom" },
];

export default function ActivityQuickForm({ open, onOpenChange, activityType, clientId, dealId, onCreated }: ActivityQuickFormProps) {
  const { user } = useAuth();
  const [profiles, setProfiles] = useState<{ user_id: string; full_name: string }[]>([]);
  const [groups, setGroups] = useState<UserGroup[]>([]);
  const [taskTypes, setTaskTypes] = useState<TaskTypeDef[]>([]);
  const [goalDefs, setGoalDefs] = useState<GoalDef[]>([]);
  const [selectedTaskType, setSelectedTaskType] = useState<TaskTypeDef | null>(null);
  const [selectedTaskKind, setSelectedTaskKind] = useState<TaskKindDef | null>(null);
  const [checklistTemplates, setChecklistTemplates] = useState<{ id: string; name: string }[]>([]);
  const [selectedChecklistId, setSelectedChecklistId] = useState<string>("");
  const [step, setStep] = useState<"type_select" | "form">("form");
  const [selectedGoalId, setSelectedGoalId] = useState<string>("");

  const tomorrow = toLocalDateStr(addLocalDays(new Date(), 1));

  const [form, setForm] = useState({
    title: "",
    due_date: tomorrow,
    due_time: "10:00",
    description: "",
    assigned_to: "",
    scope: "my" as "my" | "company",
    priority: "medium",
    assignee_type: "user" as "user" | "group" | "company",
    assignee_group_id: "",
  });

  useEffect(() => {
    Promise.all([
      supabase.from("profiles").select("user_id, full_name").order("full_name"),
      supabase.from("user_groups").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("task_type_definitions").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("activity_goal_definitions").select("id, label, activity_types").eq("is_active", true).order("sort_order"),
      supabase.from("checklist_templates").select("id, name").eq("is_active", true).order("sort_order"),
    ]).then(([p, g, t, goals, checklists]) => {
      setProfiles(p.data ?? []);
      setGroups((g.data as any[]) ?? []);
      setTaskTypes((t.data as any[]) ?? []);
      setGoalDefs((goals.data as any[]) ?? []);
      setChecklistTemplates((checklists.data as any[]) ?? []);
    });
  }, []);

  useEffect(() => {
    if (user) setForm(f => ({ ...f, assigned_to: user.id }));
  }, [user]);

  useEffect(() => {
    if (open) {
      if (activityType === "task") {
        setStep("type_select");
        setSelectedTaskType(null);
        setSelectedTaskKind(null);
        setSelectedChecklistId("");
      } else {
        setStep("form");
        setSelectedTaskType(null);
        setSelectedTaskKind(null);
      }
      setSelectedGoalId("");
      const tom = toLocalDateStr(addLocalDays(new Date(), 1));
      setForm(f => ({
        ...f,
        title: "",
        due_date: tom,
        due_time: "10:00",
        description: "",
        assigned_to: user?.id || "",
        scope: "my",
        priority: "medium",
        assignee_type: "user",
        assignee_group_id: "",
      }));
    }
  }, [open, user, activityType]);

  // Auto-set title when goal changes
  const TECH_GROUP_ID = "65b8eb2e-906f-4b40-97c0-19bb6853f17c";

  const handleGoalChange = (goalId: string) => {
    setSelectedGoalId(goalId);
    if (goalId === "__other__") {
      setForm(f => ({ ...f, title: "" }));
      return;
    }
    const goal = goalDefs.find(g => g.id === goalId);
    if (goal) {
      const prefix = GOAL_TYPE_TITLE_PREFIX[activityType] || activityType;
      const newTitle = `${prefix}: ${goal.label}`;
      // Auto-set assignment for "Kontakt techniczny"
      if (goal.label === "Kontakt techniczny") {
        setForm(f => ({ ...f, title: newTitle, assignee_type: "group", assignee_group_id: TECH_GROUP_ID }));
      } else {
        setForm(f => ({ ...f, title: newTitle }));
      }
    }
  };

  const showGoalPicker = activityType === "call" || activityType === "email" || activityType === "meeting";
  const filteredGoals = goalDefs.filter(g => g.activity_types.includes(activityType));

  const handleSelectTaskKind = (tk: TaskKindDef) => {
    setSelectedTaskKind(tk);
    if (tk.behavior === "checklist") {
      // Don't go to form yet, need to select checklist template
      if (checklistTemplates.length === 1) {
        setSelectedChecklistId(checklistTemplates[0].id);
        setForm(f => ({ ...f, title: `Checklista: ${checklistTemplates[0].name}` }));
        setStep("form");
      } else {
        // Stay on type_select but show checklist dropdown
        setForm(f => ({ ...f, title: "" }));
      }
    } else if (tk.behavior === "custom") {
      setForm(f => ({ ...f, title: "" }));
      setStep("form");
    } else {
      setForm(f => ({ ...f, title: tk.defaultTitle }));
      setStep("form");
    }
  };

  const handleSelectChecklist = (templateId: string) => {
    setSelectedChecklistId(templateId);
    const tpl = checklistTemplates.find(t => t.id === templateId);
    setForm(f => ({ ...f, title: `Checklista: ${tpl?.name || ""}` }));
    setStep("form");
  };

  // Legacy handler kept for backwards compat with non-task flows
  const handleSelectTaskType = (tt: TaskTypeDef) => {
    setSelectedTaskType(tt);
    const dueDate = new Date();
    if (tt.default_due_days) {
      dueDate.setDate(dueDate.getDate() + tt.default_due_days);
    }
    setForm(f => ({
      ...f,
      title: tt.name,
      due_date: dueDate.toISOString().split("T")[0],
      due_time: tt.default_time || "09:00",
    }));
    setStep("form");
  };

  const isTask = activityType === "task";
  const cfg = TYPE_CONFIG[activityType];
  
  const displayIcon = selectedTaskKind
    ? (selectedTaskKind.behavior === "checklist" ? ClipboardCheck : CheckSquare)
    : selectedTaskType
    ? (BEHAVIOR_ICONS[selectedTaskType.behavior] || CheckSquare)
    : cfg.icon;
  const displayTitle = selectedTaskKind
    ? `Dodaj: ${selectedTaskKind.label}`
    : selectedTaskType
    ? `Dodaj: ${selectedTaskType.name}`
    : cfg.title;
  const displayLabel = selectedTaskKind?.defaultTitle || selectedTaskType?.name || cfg.label;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = form.title || displayLabel;
    
    // Always use base activityType for DB enum; checklist behavior is tracked in metadata
    const dbActivityType = activityType;

    const resolvedGoalId = selectedGoalId && selectedGoalId !== "__other__" ? selectedGoalId : null;

    const insertData: any = {
      title: finalTitle,
      activity_type: dbActivityType,
      due_date: form.due_date || null,
      due_time: form.due_time || null,
      description: form.description || null,
      priority: form.priority,
      client_id: clientId || null,
      deal_id: dealId || null,
      is_done: false,
      created_by: user?.id,
      assigned_to: form.assignee_type === "user" ? (form.assigned_to || user?.id) : null,
      scope: form.assignee_type === "company" ? "company" : form.scope,
      assignee_type: form.assignee_type,
      assignee_user_id: form.assignee_type === "user" ? (form.assigned_to || user?.id) : null,
      assignee_group_id: form.assignee_type === "group" ? form.assignee_group_id : null,
      goal_id: resolvedGoalId,
      metadata: selectedTaskKind ? {
        task_kind: selectedTaskKind.kind,
        task_kind_label: selectedTaskKind.label,
        ...(selectedTaskKind.behavior === "checklist" && selectedChecklistId ? { template_checklist_id: selectedChecklistId } : {}),
      } : selectedTaskType ? {
        task_type_id: selectedTaskType.id,
        task_type_behavior: selectedTaskType.behavior,
        ...(selectedTaskType.checklist_template_id ? { template_checklist_id: selectedTaskType.checklist_template_id } : {}),
      } : {},
    };

    const { data: inserted, error } = await supabase.from("activities").insert(insertData).select("id").single();
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
      return;
    }

    // Checklist run creation (from new TaskKind or legacy TaskType)
    const checklistTemplateId = selectedTaskKind?.behavior === "checklist" ? selectedChecklistId
      : selectedTaskType?.behavior === "checklist" ? selectedTaskType.checklist_template_id
      : null;

    if (checklistTemplateId && inserted) {
      const { data: tplItems } = await supabase
        .from("checklist_template_items")
        .select("*")
        .eq("template_id", checklistTemplateId)
        .eq("is_active", true)
        .order("sort_order");

      const { data: run } = await supabase.from("checklist_runs").insert({
        deal_id: dealId || null,
        template_id: checklistTemplateId,
        activity_id: inserted.id,
        created_by: user?.id,
        status: "open",
      } as any).select("id").single();

      if (run && tplItems && tplItems.length > 0) {
        const runItems = tplItems.map((item: any, idx: number) => ({
          run_id: run.id,
          item_id: item.id,
          label: item.label,
          is_required: item.is_required,
          sort_order: idx,
          status: "missing",
        }));
        await supabase.from("checklist_run_items").insert(runItems as any);
      }

      await supabase.from("activities").update({
        metadata: {
          ...insertData.metadata,
          checklist_id: run?.id,
        },
      } as any).eq("id", inserted.id);
    }

    const assigneeLabel = form.assignee_type === "user"
      ? profiles.find(p => p.user_id === (form.assigned_to || user?.id))?.full_name
      : form.assignee_type === "group"
      ? `Grupa: ${groups.find(g => g.id === form.assignee_group_id)?.name}`
      : "Firma";
    
    await logTimelineEvent({
      eventType: "activity_created",
      title: `Utworzono działanie: ${finalTitle}`,
      description: `Termin: ${form.due_date} ${form.due_time}, przypisano: ${assigneeLabel}`,
      clientId: clientId || null,
      dealId: dealId || null,
      entityType: "activity",
      userId: user?.id,
      metadata: { 
        activity_type: dbActivityType, 
        priority: form.priority, 
        assignee_type: form.assignee_type,
        task_kind: selectedTaskKind?.kind,
        task_kind_label: selectedTaskKind?.label,
        task_type_behavior: selectedTaskType?.behavior,
        ...(form.description ? { has_manual_note: true } : {}),
      },
    });
    
    toast({ title: `${finalTitle} – zaplanowano` });
    onCreated?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {/* Step 1: Task Kind Selection (only for "task") */}
        {step === "type_select" && isTask && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckSquare className="h-5 w-5 text-primary" /> Wybierz rodzaj zadania
              </DialogTitle>
              <DialogDescription>
                Jaki typ zadania chcesz utworzyć?
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-2 py-2">
              {TASK_KINDS.map(tk => {
                const isActive = selectedTaskKind?.kind === tk.kind;
                return (
                  <button
                    key={tk.kind}
                    onClick={() => handleSelectTaskKind(tk)}
                    className={cn(
                      "flex flex-col items-center gap-2 p-4 rounded-lg border border-border",
                      "hover:border-primary hover:bg-primary/5 transition-all text-center",
                      isActive && "ring-2 ring-primary bg-primary/5 border-primary",
                    )}
                  >
                    <span className="text-2xl">{tk.icon}</span>
                    <span className="text-sm font-medium">{tk.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Checklist template dropdown (shown when CHECKLIST kind selected but >1 templates) */}
            {selectedTaskKind?.behavior === "checklist" && checklistTemplates.length > 1 && (
              <div className="space-y-1">
                <Label className="text-xs">Wybierz checklistę</Label>
                <Select value={selectedChecklistId} onValueChange={handleSelectChecklist}>
                  <SelectTrigger><SelectValue placeholder="Wybierz checklistę..." /></SelectTrigger>
                  <SelectContent>
                    {checklistTemplates.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {selectedTaskKind?.behavior === "checklist" && checklistTemplates.length === 0 && (
              <p className="text-xs text-muted-foreground text-center">Brak dostępnych szablonów checklist</p>
            )}
          </>
        )}

        {/* Step 2: Form */}
        {step === "form" && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {(selectedTaskKind || selectedTaskType) && (
                  <Button variant="ghost" size="icon" className="h-7 w-7 -ml-1" onClick={() => { setStep("type_select"); setSelectedTaskType(null); setSelectedTaskKind(null); setSelectedChecklistId(""); }}>
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                )}
                {React.createElement(displayIcon, { className: "h-5 w-5 text-primary" })}
                {displayTitle}
              </DialogTitle>
              {(selectedTaskKind?.behavior === "checklist" || selectedTaskType?.behavior === "checklist") && (
                <DialogDescription>
                  Po utworzeniu otworzy się modal z pozycjami checklisty
                </DialogDescription>
              )}
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-3">
              {/* Goal picker for call/email/meeting */}
              {showGoalPicker && filteredGoals.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs flex items-center gap-1"><Target className="h-3 w-3" /> Cel / powód</Label>
                  <Select value={selectedGoalId} onValueChange={handleGoalChange}>
                    <SelectTrigger><SelectValue placeholder="Wybierz cel / powód..." /></SelectTrigger>
                    <SelectContent>
                      {filteredGoals.map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
                      ))}
                      <SelectItem value="__other__">Inne...</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Title (editable for custom tasks, other tasks with default title, or "Inne" goal) */}
              {(isTask || selectedGoalId === "__other__") && (
                <div className="space-y-1">
                  <Label className="text-xs">{isTask ? (selectedTaskKind?.behavior === "custom" ? "Tytuł *" : "Nazwa zadania") : "Tytuł"}</Label>
                  <Input
                    value={form.title}
                    onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                    placeholder={displayLabel || "Wpisz tytuł zadania..."}
                    required={selectedTaskKind?.behavior === "custom"}
                  />
                </div>
              )}

              {/* Date presets for email type */}
              {activityType === "email" && (
                <div className="space-y-1">
                  <Label className="text-xs">Szybki termin</Label>
                  <div className="flex gap-1 flex-wrap">
                    {[
                      { label: "Jutro 10:00", days: 1, time: "10:00" },
                      { label: "+3 dni 10:00", days: 3, time: "10:00" },
                      { label: "+7 dni 10:00", days: 7, time: "10:00" },
                    ].map(preset => {
                      const presetDate = toLocalDateStr(addLocalDays(new Date(), preset.days));
                      const isActive = form.due_date === presetDate && form.due_time === preset.time;
                      return (
                        <Button
                          key={preset.label}
                          type="button"
                          size="sm"
                          variant={isActive ? "default" : "outline"}
                          className="h-7 text-xs px-2"
                          onClick={() => setForm(f => ({ ...f, due_date: presetDate, due_time: preset.time }))}
                        >
                          {preset.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <div className="space-y-1 flex-1">
                  <Label className="text-xs">Data</Label>
                  <Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
                </div>
                <div className="space-y-1 w-24">
                  <Label className="text-xs">Godzina</Label>
                  <Input type="time" value={form.due_time} onChange={e => setForm(f => ({ ...f, due_time: e.target.value }))} />
                </div>
              </div>
              {isDateTimeInPast(form.due_date, form.due_time) && (
                <Alert variant="destructive" className="py-2 px-3">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">Termin musi być w przyszłości</AlertDescription>
                </Alert>
              )}
              <div className="space-y-1">
                <Label className="text-xs">Notatka</Label>
                <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Dodaj notatkę..." className="min-h-[60px]" />
              </div>

              {/* Assignee type */}
              <div className="space-y-1">
                <Label className="text-xs">Przypisz do</Label>
                <div className="flex gap-1">
                  <Button type="button" variant={form.assignee_type === "user" ? "default" : "outline"} size="sm" className="gap-1 text-xs h-7" onClick={() => setForm(f => ({ ...f, assignee_type: "user" }))}>
                    <User className="h-3 w-3" /> Użytkownik
                  </Button>
                  <Button type="button" variant={form.assignee_type === "group" ? "default" : "outline"} size="sm" className="gap-1 text-xs h-7" onClick={() => setForm(f => ({ ...f, assignee_type: "group" }))}>
                    <Users className="h-3 w-3" /> Grupa
                  </Button>
                  <Button type="button" variant={form.assignee_type === "company" ? "default" : "outline"} size="sm" className="gap-1 text-xs h-7" onClick={() => setForm(f => ({ ...f, assignee_type: "company" }))}>
                    <Building2 className="h-3 w-3" /> Firma
                  </Button>
                </div>
              </div>

              {form.assignee_type === "user" && (
                <div className="space-y-1">
                  <Label className="text-xs">Właściciel</Label>
                  <Select value={form.assigned_to} onValueChange={v => setForm(f => ({ ...f, assigned_to: v }))}>
                    <SelectTrigger><SelectValue placeholder="Wybierz osobę" /></SelectTrigger>
                    <SelectContent>
                      {profiles.map(p => (
                        <SelectItem key={p.user_id} value={p.user_id}>
                          {p.full_name || "Bez nazwy"} {p.user_id === user?.id ? "(ja)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {form.assignee_type === "group" && (
                <div className="space-y-1">
                  <Label className="text-xs">Grupa</Label>
                  <Select value={form.assignee_group_id} onValueChange={v => setForm(f => ({ ...f, assignee_group_id: v }))}>
                    <SelectTrigger><SelectValue placeholder="Wybierz grupę" /></SelectTrigger>
                    <SelectContent>
                      {groups.map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                  <Label className="text-xs">Priorytet</Label>
                  <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PRIORITY_OPTIONS.map(p => (
                        <SelectItem key={p.value} value={p.value}>
                          <span className="flex items-center gap-1.5">
                            <span className={cn("h-2 w-2 rounded-full", p.dotClass)} />
                            {p.label}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
              </div>

              {/* Checklist info badge */}
              {(selectedTaskKind?.behavior === "checklist" || selectedTaskType?.behavior === "checklist") && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-accent border border-border">
                  <ClipboardCheck className="h-4 w-4 text-primary" />
                  <span className="text-xs text-muted-foreground">Po zapisaniu otworzy się checklista z pozycjami do wypełnienia</span>
                </div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button>
                <Button type="submit" disabled={isDateTimeInPast(form.due_date, form.due_time) || (selectedTaskKind?.behavior === "custom" && !form.title.trim())}>Zapisz</Button>
              </div>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
