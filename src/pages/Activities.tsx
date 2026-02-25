import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus, Clock,
  List, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Flag, User, Building2, Users,
  AlertTriangle, Check, X, RotateCcw, Trash2, Hand
} from "lucide-react";
import ClientsTimeline from "@/components/clients/ClientsTimeline";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { getActivityCfg } from "@/utils/activityConfig";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { OutcomeModal, getOutcomeLabel } from "@/components/activities/OutcomeModal";
import type { OutcomeResult } from "@/hooks/useActivityActions";
import ChecklistTaskModal from "@/components/activities/ChecklistTaskModal";

type ActivityType = "call" | "meeting" | "email" | "task" | "note" | "visit" | "measurement" | "offer_preparation" | "follow_up" | "contract_preparation" | "invoice_issue" | "deadline" | "lunch" | "checklist_task" | "status_change" | "file_upload" | "system";
type ViewMode = "list" | "calendar" | "timeline";
type TimeFilter = "todo" | "overdue" | "today" | "tomorrow" | "this_week" | "done" | "canceled";
type ScopeTab = "my" | "company";

interface Activity {
  id: string;
  title: string;
  description: string | null;
  activity_type: ActivityType;
  due_date: string | null;
  due_time: string | null;
  end_time: string | null;
  is_done: boolean;
  status: string | null;
  priority: string | null;
  assigned_to: string | null;
  created_by: string | null;
  client_id: string | null;
  deal_id: string | null;
  contact_id: string | null;
  scope: string | null;
  created_at: string;
  completed_at?: string | null;
  metadata: any;
  outcome?: string | null;
  outcome_note?: string | null;
  canceled_reason?: string | null;
  canceled_by?: string | null;
  assignee_type?: string;
  assignee_user_id?: string | null;
  assignee_group_id?: string | null;
  claimed_by_user_id?: string | null;
  claimed_at?: string | null;
  client?: { name: string } | null;
  contact?: { first_name: string; last_name: string } | null;
  deal?: { title: string; pipeline_stage_id: string | null } | null;
}

interface Profile {
  user_id: string;
  full_name: string;
}

const MAIN_TYPES = ["call", "meeting", "email", "task"].map(key => ({ key, ...getActivityCfg(key) }));

function getTypeConfig(type: string) {
  return getActivityCfg(type);
}

const TIME_FILTERS: { key: TimeFilter; label: string; icon?: typeof Clock }[] = [
  { key: "todo", label: "Do zrobienia" },
  { key: "overdue", label: "Zaległe", icon: AlertTriangle },
  { key: "today", label: "Dzisiaj" },
  { key: "tomorrow", label: "Jutro" },
  { key: "this_week", label: "Ten tydzień" },
  { key: "done", label: "Wykonane" },
  { key: "canceled", label: "Anulowane" },
];

import { PRIORITY_OPTIONS, getPriorityConfig } from "@/utils/priorityConfig";


function getWeekDates(date: Date): Date[] {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return Array.from({ length: 7 }, (_, i) => {
    const dd = new Date(monday);
    dd.setDate(monday.getDate() + i);
    return dd;
  });
}

function formatDateKey(d: Date) {
  return d.toISOString().split("T")[0];
}

const DAY_NAMES = ["pon", "wt", "śr", "czw", "pt", "sob", "ndz"];

export default function Activities() {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const isMobile = useIsMobile();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("todo");
  const [scopeTab, setScopeTab] = useState<ScopeTab>("my");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  // Outcome modal state
  const [outcomeModalOpen, setOutcomeModalOpen] = useState(false);
  const [pendingMarkDoneActivity, setPendingMarkDoneActivity] = useState<Activity | null>(null);
  const [checklistActivity, setChecklistActivity] = useState<Activity | null>(null);
  const [checklistProgress, setChecklistProgress] = useState<Record<string, { done: number; total: number }>>({});

  const [weekStart, setWeekStart] = useState(() => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(now.getFullYear(), now.getMonth(), diff);
  });

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [clients, setClients] = useState<{ id: string; name: string }[]>([]);
  const [deals, setDeals] = useState<{ id: string; title: string; client_id: string }[]>([]);
  const [stages, setStages] = useState<{ id: string; name: string }[]>([]);
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [showCalDone, setShowCalDone] = useState(false);
  const [showCalCanceled, setShowCalCanceled] = useState(false);
  const [userGroups, setUserGroups] = useState<{ id: string; name: string }[]>([]);

  // Create form
  const [form, setForm] = useState({
    title: "",
    activity_type: "call" as string,
    due_date: new Date().toISOString().split("T")[0],
    due_time: "09:00",
    end_time: "",
    description: "",
    priority: "medium",
    client_id: "",
    deal_id: "",
    assigned_to: "",
    scope: "my" as "my" | "company",
    is_done: false,
    assignee_type: "user" as "user" | "group" | "company",
    assignee_group_id: "",
  });

  const loadLookups = async () => {
    const [c, d, p, s, g] = await Promise.all([
      supabase.from("clients").select("id, name").order("name"),
      supabase.from("deals").select("id, title, client_id").order("title"),
      supabase.from("profiles").select("user_id, full_name").order("full_name"),
      supabase.from("pipeline_stages").select("id, name").order("sort_order"),
      supabase.from("user_groups").select("id, name").eq("is_active", true).order("sort_order"),
    ]);
    setClients(c.data ?? []);
    setDeals(d.data ?? []);
    setProfiles(p.data ?? []);
    setStages(s.data ?? []);
    setUserGroups((g.data as any[]) ?? []);
  };

  const getProfileName = (userId: string | null) => {
    if (!userId) return "—";
    return profiles.find(p => p.user_id === userId)?.full_name || "—";
  };

  const load = async () => {
    if (!user) return;
    const today = new Date().toISOString().split("T")[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
    const weekDates = getWeekDates(new Date());
    const thisWeekStart = formatDateKey(weekDates[0]);
    const thisWeekEnd = formatDateKey(weekDates[6]);

    let query = supabase
      .from("activities")
      .select("*, client:clients(name), contact:contacts(first_name, last_name), deal:deals(title, pipeline_stage_id, clients(name))")
      .not("activity_type", "in", '("status_change","file_upload","system")')
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("due_time", { ascending: true, nullsFirst: false }) as any;

    // Scope filter
    if (scopeTab === "my") {
      // My: assigned to me directly OR claimed by me
      query = query.or(`assigned_to.eq.${user.id},claimed_by_user_id.eq.${user.id},assignee_user_id.eq.${user.id}`);
    }
    // "company" shows all (admins always see all)

    // Time filter
    if (timeFilter === "todo") {
      query = query.not("status", "in", '("done","canceled")');
    } else if (timeFilter === "overdue") {
      query = query.lt("due_date", today).eq("status", "open");
    } else if (timeFilter === "today") {
      query = query.eq("due_date", today).eq("status", "open");
    } else if (timeFilter === "tomorrow") {
      query = query.eq("due_date", tomorrow).eq("status", "open");
    } else if (timeFilter === "this_week") {
      query = query.gte("due_date", thisWeekStart).lte("due_date", thisWeekEnd).eq("status", "open");
    } else if (timeFilter === "done") {
      query = query.eq("status", "done");
    } else if (timeFilter === "canceled") {
      query = query.eq("status", "canceled");
    }

    // Type filter
    if (typeFilter !== "all") {
      query = query.eq("activity_type", typeFilter);
    }

    // Owner filter
    if (ownerFilter !== "all") {
      query = query.eq("assigned_to", ownerFilter);
    }

    // Priority filter
    if (priorityFilter !== "all") {
      query = query.eq("priority", priorityFilter);
    }

    // Date range filter
    if (dateFrom) query = query.gte("due_date", dateFrom);
    if (dateTo) query = query.lte("due_date", dateTo);

    const { data } = await query;
    let results = (data as any[]) ?? [];

    // Client-side stage filter (through deal relationship)
    if (stageFilter !== "all") {
      results = results.filter(a => a.deal?.pipeline_stage_id === stageFilter);
    }

    setActivities(results);

    // Load checklist progress
    const isChecklist = (a: any) => a.activity_type === "checklist_task" || a.metadata?.template_checklist_id || /^checklist/i.test(a.title || "");
    const checklistActs = results.filter(isChecklist);
    if (checklistActs.length > 0) {
      const actIds = checklistActs.map(a => a.id);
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
  };

  useEffect(() => { load(); }, [user, typeFilter, timeFilter, scopeTab, ownerFilter, priorityFilter, dateFrom, dateTo, stageFilter]);
  useEffect(() => { loadLookups(); }, []);
  useEffect(() => {
    if (user && !form.assigned_to) setForm(f => ({ ...f, assigned_to: user.id }));
  }, [user]);

  // Intercept checkbox for call/meeting → open OutcomeModal, else direct toggle
  const toggleDone = async (id: string, done: boolean) => {
    const activity = activities.find(a => a.id === id) || calData.find(a => a.id === id);
    if (!activity) return;

    if (!done) {
      // Unchecking: reopen directly
      await supabase.from("activities").update({ is_done: false, status: "open", outcome: null, completed_at: null } as any).eq("id", id);
      await logTimelineEvent({
        eventType: "activity_reopened",
        title: `Ponownie otwarto: ${activity.title}`,
        clientId: activity.client_id,
        dealId: activity.deal_id,
        entityType: "activity",
        entityId: id,
        userId: user?.id,
      });
      load();
      return;
    }

    // Checking: for checklist_task show ChecklistTaskModal
    const isChecklist = activity.activity_type === "checklist_task" || (activity.metadata as any)?.template_checklist_id || /^checklist/i.test(activity.title || "");
    if (isChecklist) {
      setChecklistActivity(activity);
      return;
    }

    // Checking: for call/meeting show OutcomeModal
    if (activity.activity_type === "call" || activity.activity_type === "meeting") {
      setPendingMarkDoneActivity(activity);
      setOutcomeModalOpen(true);
      return;
    }

    // Other types: direct done
    await supabase.from("activities").update({ is_done: true, status: "done", completed_at: new Date().toISOString() } as any).eq("id", id);
    await logTimelineEvent({
      eventType: "activity_completed",
      title: `Wykonano: ${activity.title}`,
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: id,
      userId: user?.id,
    });
    load();
  };

  const handleCancel = async (id: string) => {
    const activity = activities.find(a => a.id === id) || calData.find(a => a.id === id);
    await supabase.from("activities").update({ status: "canceled", is_done: false } as any).eq("id", id);
    if (activity) {
      await logTimelineEvent({
        eventType: "activity_canceled",
        title: `Anulowano: ${activity.title}`,
        clientId: activity.client_id,
        dealId: activity.deal_id,
        entityType: "activity",
        entityId: id,
        userId: user?.id,
      });
    }
    toast({ title: "Anulowano działanie" });
    setEditingActivity(null);
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const typeCfg = getTypeConfig(form.activity_type);
    const insertData: any = {
      title: form.title || typeCfg.label,
      activity_type: form.activity_type,
      due_date: form.due_date || null,
      due_time: form.due_time || null,
      end_time: form.end_time || null,
      description: form.description || null,
      priority: form.priority,
      client_id: form.client_id || null,
      deal_id: form.deal_id || null,
      is_done: form.is_done,
      status: form.is_done ? "done" : "open",
      created_by: user?.id,
      assigned_to: form.assignee_type === "user" ? (form.assigned_to || user?.id) : null,
      scope: form.assignee_type === "company" ? "company" : form.scope,
      assignee_type: form.assignee_type,
      assignee_user_id: form.assignee_type === "user" ? (form.assigned_to || user?.id) : null,
      assignee_group_id: form.assignee_type === "group" ? form.assignee_group_id : null,
    };
    const { error } = await supabase.from("activities").insert(insertData);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      await logTimelineEvent({
        eventType: "activity_created",
        title: `Utworzono działanie: ${form.title || typeCfg.label}`,
        description: `Termin: ${form.due_date} ${form.due_time}, priorytet: ${form.priority}`,
        clientId: form.client_id || null,
        dealId: form.deal_id || null,
        entityType: "activity",
        userId: user?.id,
        metadata: { activity_type: form.activity_type, priority: form.priority },
      });
      toast({ title: "Działanie dodane" });
      setDialogOpen(false);
      resetForm();
      load();
    }
  };

  const resetForm = () => {
    setForm({
      title: "", activity_type: "call", due_date: new Date().toISOString().split("T")[0],
      due_time: "09:00", end_time: "", description: "", priority: "medium",
      client_id: "", deal_id: "", assigned_to: user?.id || "", scope: "my", is_done: false,
      assignee_type: "user", assignee_group_id: "",
    });
  };

  // Edit activity inline (from calendar/list click)
  const handleUpdateActivity = async () => {
    if (!editingActivity) return;
    const original = activities.find(a => a.id === editingActivity.id) || calData.find(a => a.id === editingActivity.id);
    
    const updateData: any = {
      due_date: editingActivity.due_date,
      due_time: editingActivity.due_time,
      priority: editingActivity.priority,
      description: editingActivity.description,
      is_done: editingActivity.is_done,
      status: editingActivity.status || "open",
    };
    
    await supabase.from("activities").update(updateData).eq("id", editingActivity.id);

    // Log date/time changes
    if (original && (original.due_date !== editingActivity.due_date || original.due_time !== editingActivity.due_time)) {
      await logTimelineEvent({
        eventType: "activity_updated",
        title: `Zmieniono termin: ${editingActivity.title}`,
        description: `${original.due_date || "?"} ${original.due_time?.slice(0,5) || ""} → ${editingActivity.due_date || "?"} ${editingActivity.due_time?.slice(0,5) || ""}`,
        clientId: editingActivity.client_id,
        dealId: editingActivity.deal_id,
        entityType: "activity",
        entityId: editingActivity.id,
        userId: user?.id,
        metadata: { old_date: original.due_date, old_time: original.due_time, new_date: editingActivity.due_date, new_time: editingActivity.due_time },
      });
    }
    // Log priority changes
    if (original && original.priority !== editingActivity.priority) {
      await logTimelineEvent({
        eventType: "activity_updated",
        title: `Zmieniono priorytet: ${editingActivity.title}`,
        description: `${original.priority} → ${editingActivity.priority}`,
        clientId: editingActivity.client_id,
        dealId: editingActivity.deal_id,
        entityType: "activity",
        entityId: editingActivity.id,
        userId: user?.id,
        metadata: { old_priority: original.priority, new_priority: editingActivity.priority },
      });
    }
    toast({ title: "Zaktualizowano" });
    setEditingActivity(null);
    load();
  };

  // handleMarkDone now routes through OutcomeModal for call/meeting
  const handleMarkDone = () => {
    if (!editingActivity) return;
    if (editingActivity.activity_type === "call" || editingActivity.activity_type === "meeting") {
      setPendingMarkDoneActivity(editingActivity);
      setOutcomeModalOpen(true);
      setEditingActivity(null);
      return;
    }
    // Direct done for other types
    (async () => {
      await supabase.from("activities").update({ is_done: true, status: "done", completed_at: new Date().toISOString() } as any).eq("id", editingActivity.id);
      await logTimelineEvent({
        eventType: "activity_completed",
        title: `Wykonano: ${editingActivity.title}`,
        clientId: editingActivity.client_id,
        dealId: editingActivity.deal_id,
        entityType: "activity",
        entityId: editingActivity.id,
        userId: user?.id,
      });
      toast({ title: "Oznaczono jako wykonane" });
      setEditingActivity(null);
      load();
    })();
  };

  // Called when OutcomeModal confirms
  const handleOutcomeConfirm = async (result: OutcomeResult) => {
    const activity = pendingMarkDoneActivity;
    if (!activity) return;

    const updateData: any = {
      outcome: result.outcome,
      outcome_note: result.outcome_note ?? null,
      canceled_reason: result.canceled_reason ?? null,
      canceled_by: result.canceled_by ?? null,
      status: result.status,
      is_done: result.status === "done",
    };

    // For rescheduled meetings: update date/time and keep open
    if (result.newDueDate) {
      updateData.due_date = result.newDueDate;
      updateData.due_time = result.newDueTime ?? activity.due_time;
    }

    await supabase.from("activities").update(updateData as any).eq("id", activity.id);

    const outcomeLabel = result.outcome;
    await logTimelineEvent({
      eventType: result.status === "done" ? "activity_completed" : result.status === "canceled" ? "activity_canceled" : "activity_updated",
      title: result.status === "done" ? `Wykonano: ${activity.title}` : result.status === "canceled" ? `Anulowano: ${activity.title}` : `Przełożono: ${activity.title}`,
      description: [outcomeLabel, result.outcome_note, result.canceled_reason].filter(Boolean).join(" · "),
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: activity.id,
      userId: user?.id,
      metadata: { outcome: result.outcome, outcome_note: result.outcome_note, canceled_by: result.canceled_by },
    });

    // Create follow-up if requested (for no_answer/busy calls)
    if (result.createFollowUp && result.followUpDate) {
      await supabase.from("activities").insert({
        title: activity.title,
        activity_type: activity.activity_type,
        due_date: result.followUpDate,
        due_time: result.followUpTime ?? "10:00",
        priority: activity.priority ?? "medium",
        client_id: activity.client_id,
        deal_id: activity.deal_id,
        assigned_to: activity.assigned_to,
        created_by: user?.id,
        status: "open",
        scope: activity.scope ?? "my",
        description: `Follow-up po: ${activity.title}`,
      } as any);
      toast({ title: "Wynik zapisany", description: "Utworzono follow-up." });
    } else {
      toast({ title: "Wynik zapisany" });
    }

    setPendingMarkDoneActivity(null);
    load();
  };

  const handleCancelActivity = async () => {
    if (!editingActivity) return;
    await supabase.from("activities").update({ status: "canceled", is_done: false } as any).eq("id", editingActivity.id);
    await logTimelineEvent({
      eventType: "activity_canceled",
      title: `Anulowano: ${editingActivity.title}`,
      clientId: editingActivity.client_id,
      dealId: editingActivity.deal_id,
      entityType: "activity",
      entityId: editingActivity.id,
      userId: user?.id,
    });
    toast({ title: "Anulowano działanie" });
    setEditingActivity(null);
    load();
  };

  const handleReopenActivity = async () => {
    if (!editingActivity) return;
    await supabase.from("activities").update({ status: "open", is_done: false, outcome: null } as any).eq("id", editingActivity.id);
    await logTimelineEvent({
      eventType: "activity_reopened",
      title: `Ponownie otwarto: ${editingActivity.title}`,
      clientId: editingActivity.client_id,
      dealId: editingActivity.deal_id,
      entityType: "activity",
      entityId: editingActivity.id,
      userId: user?.id,
    });
    toast({ title: "Ponownie otwarto działanie" });
    setEditingActivity(null);
    load();
  };

  const handleClaimActivity = async (activityId: string) => {
    if (!user) return;
    await supabase.from("activities").update({
      claimed_by_user_id: user.id,
      claimed_at: new Date().toISOString(),
      assigned_to: user.id,
    } as any).eq("id", activityId);
    toast({ title: "Przejęto działanie" });
    load();
  };

  const handleDeleteActivity = async () => {
    if (!editingActivity) return;
    await supabase.from("activities").delete().eq("id", editingActivity.id);
    toast({ title: "Działanie usunięte" });
    setEditingActivity(null);
    load();
  };

  // Drag & drop handler
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const handleDragDrop = async (activityId: string, newDate: string, newTime: string | null) => {
    const activity = calData.find(a => a.id === activityId);
    if (!activity) return;
    const oldDate = activity.due_date;
    const oldTime = activity.due_time;
    if (oldDate === newDate && (!newTime || oldTime?.slice(0, 5) === newTime)) return;

    await supabase.from("activities").update({
      due_date: newDate,
      ...(newTime ? { due_time: newTime } : {}),
    } as any).eq("id", activityId);

    await logTimelineEvent({
      eventType: "activity_updated",
      title: `Zmieniono termin: ${activity.title}`,
      description: `${oldDate || "?"} ${oldTime?.slice(0,5) || ""} → ${newDate} ${newTime || oldTime?.slice(0,5) || ""}`,
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: activityId,
      userId: user?.id,
      metadata: { old_date: oldDate, old_time: oldTime, new_date: newDate, new_time: newTime || oldTime },
    });

    toast({ title: "Zmieniono termin działania" });
    setDraggedId(null);

    // Reload calendar data
    const start = formatDateKey(calWeekDates[0]);
    const end = formatDateKey(calWeekDates[6]);
    let query = supabase
      .from("activities")
      .select("*, client:clients(name), deal:deals(title, pipeline_stage_id)")
      .not("activity_type", "in", '("status_change","file_upload","system")')
      .gte("due_date", start)
      .lte("due_date", end)
      .order("due_time", { ascending: true, nullsFirst: false }) as any;
    if (scopeTab === "my" && user) query = query.eq("assigned_to", user.id);
    if (typeFilter !== "all") query = query.eq("activity_type", typeFilter);
    if (priorityFilter !== "all") query = query.eq("priority", priorityFilter);
    const { data } = await query;
    setCalData((data as any[]) ?? []);
  };

  // Calendar
  const calWeekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const [calData, setCalData] = useState<Activity[]>([]);

  useEffect(() => {
    if (viewMode !== "calendar" || !user) return;
    const start = formatDateKey(calWeekDates[0]);
    const end = formatDateKey(calWeekDates[6]);
    let query = supabase
      .from("activities")
      .select("*, client:clients(name), deal:deals(title, pipeline_stage_id)")
      .not("activity_type", "in", '("status_change","file_upload","system")')
      .gte("due_date", start)
      .lte("due_date", end)
      .order("due_time", { ascending: true, nullsFirst: false }) as any;

    if (scopeTab === "my") query = query.eq("assigned_to", user.id);
    if (typeFilter !== "all") query = query.eq("activity_type", typeFilter);
    if (priorityFilter !== "all") query = query.eq("priority", priorityFilter);

    query.then(({ data }) => setCalData((data as any[]) ?? []));
  }, [viewMode, weekStart, typeFilter, scopeTab, priorityFilter, user]);

  const calGrouped = useMemo(() => {
    const map: Record<string, Activity[]> = {};
    calWeekDates.forEach(d => { map[formatDateKey(d)] = []; });
    calData
      .filter(a => {
        if (a.status === "done") return showCalDone;
        if (a.status === "canceled") return showCalCanceled;
        return true; // open
      })
      .forEach(a => { if (a.due_date && map[a.due_date]) map[a.due_date].push(a); });
    return map;
  }, [calData, calWeekDates, showCalDone, showCalCanceled]);

  const prevWeek = () => setWeekStart(new Date(weekStart.getTime() - 7 * 86400000));
  const nextWeek = () => setWeekStart(new Date(weekStart.getTime() + 7 * 86400000));
  const goToday = () => {
    const now = new Date();
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1);
    setWeekStart(new Date(now.getFullYear(), now.getMonth(), diff));
  };

  const todayKey = formatDateKey(new Date());

  const overdueCnt = useMemo(() => {
    if (!user) return 0;
    return activities.filter(a => !a.is_done && a.due_date && a.due_date < todayKey).length;
  }, [activities, todayKey]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-bold flex items-center gap-2">
          {(() => { const I = getActivityCfg("task").icon; return <I className="h-5 w-5 text-primary" />; })()} Działania
          {overdueCnt > 0 && timeFilter !== "overdue" && (
            <Badge variant="destructive" className="text-[10px] h-5">{overdueCnt} zaległe</Badge>
          )}
        </h1>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex rounded-lg border border-border overflow-hidden">
            <Button variant={viewMode === "list" ? "default" : "ghost"} size="sm" className="rounded-none h-8" onClick={() => setViewMode("list")}>
              <List className="h-4 w-4 mr-1" /> Lista
            </Button>
            <Button variant={viewMode === "calendar" ? "default" : "ghost"} size="sm" className="rounded-none h-8" onClick={() => setViewMode("calendar")}>
              <CalendarDays className="h-4 w-4 mr-1" /> Kalendarz
            </Button>
            <Button variant={viewMode === "timeline" ? "default" : "ghost"} size="sm" className="rounded-none h-8" onClick={() => setViewMode("timeline")}>
              <CalendarRange className="h-4 w-4 mr-1" /> Oś czasu
            </Button>
          </div>
          <Button onClick={() => { resetForm(); setDialogOpen(true); }} className="gap-1.5 h-8">
            <Plus className="h-4 w-4" /> Działanie
          </Button>
        </div>
      </div>

      {/* Scope tabs: Moje / Firma — ukryte w osi czasu */}
      {viewMode !== "timeline" && (
        <div className="flex items-center gap-3">
          <Tabs value={scopeTab} onValueChange={(v) => setScopeTab(v as ScopeTab)}>
            <TabsList className="h-9">
              <TabsTrigger value="my" className="gap-1.5 text-xs h-7">
                <User className="h-3.5 w-3.5" /> Moje
              </TabsTrigger>
              <TabsTrigger value="company" className="gap-1.5 text-xs h-7">
                <Building2 className="h-3.5 w-3.5" /> Firma
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <span className="text-sm text-muted-foreground">{activities.length} działań</span>
        </div>
      )}

      {/* Status tabs — tylko w widoku listy */}
      {viewMode === "list" && (
        <div className="flex gap-1.5 flex-wrap">
          {TIME_FILTERS.map(f => {
            const isOverdueTab = f.key === "overdue";
            return (
              <Button
                key={f.key}
                variant={timeFilter === f.key ? "default" : "outline"}
                size="sm"
                className={cn("gap-1 h-7 text-xs", isOverdueTab && timeFilter !== f.key && overdueCnt > 0 && "border-destructive/50 text-destructive")}
                onClick={() => setTimeFilter(f.key)}
              >
                {f.icon && <f.icon className="h-3 w-3" />}
                {f.label}
                {isOverdueTab && overdueCnt > 0 && (
                  <Badge variant={timeFilter === f.key ? "secondary" : "destructive"} className="h-4 px-1 text-[10px] ml-0.5">{overdueCnt}</Badge>
                )}
              </Button>
            );
          })}
        </div>
      )}

      {viewMode !== "timeline" && (
      <>
      {/* Type filter chips */}
      <div className="flex gap-1.5 flex-wrap">
        <Button variant={typeFilter === "all" ? "default" : "outline"} size="sm" className="h-7 text-xs" onClick={() => setTypeFilter("all")}>Wszystko</Button>
        {MAIN_TYPES.map(t => {
          const Icon = t.icon;
          return (
            <Button key={t.key} variant={typeFilter === t.key ? "default" : "outline"} size="sm" className="gap-1 h-7 text-xs" onClick={() => setTypeFilter(t.key)}>
              <Icon className={cn("h-3 w-3", typeFilter !== t.key && t.color)} /> {t.label}
            </Button>
          );
        })}
      </div>
      </>
      )}

      {viewMode !== "timeline" && (
      <div className="flex items-center gap-2 flex-wrap">
        {scopeTab === "company" && (
          <Select value={ownerFilter} onValueChange={setOwnerFilter}>
            <SelectTrigger className="h-7 w-[160px] text-xs"><SelectValue placeholder="Użytkownik" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Wszyscy</SelectItem>
              {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-7 w-[120px] text-xs"><SelectValue placeholder="Priorytet" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Priorytet</SelectItem>
            <SelectItem value="high">Wysoki</SelectItem>
            <SelectItem value="medium">Normalny</SelectItem>
            <SelectItem value="low">Niski</SelectItem>
          </SelectContent>
        </Select>
        {/* Etap lejka — tylko lista (działa client-side przez deal.pipeline_stage_id) */}
        {viewMode === "list" && (
          <Select value={stageFilter} onValueChange={setStageFilter}>
            <SelectTrigger className="h-7 w-[150px] text-xs"><SelectValue placeholder="Etap lejka" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Etap lejka</SelectItem>
              {stages.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {viewMode === "list" && (
          <div className="flex items-center gap-1.5 ml-auto">
            <Label className="text-[10px] text-muted-foreground">Od:</Label>
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-7 w-[120px] text-xs" />
            <Label className="text-[10px] text-muted-foreground">Do:</Label>
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-7 w-[120px] text-xs" />
            {(dateFrom || dateTo) && (
              <Button variant="ghost" size="sm" className="h-7 text-xs px-1.5" onClick={() => { setDateFrom(""); setDateTo(""); }}>✕</Button>
            )}
          </div>
        )}
        {/* Checkboxy wykonane/anulowane — tylko kalendarz */}
        {viewMode === "calendar" && (
          <div className="flex items-center gap-3 ml-auto">
            <button
              onClick={() => setShowCalDone(v => !v)}
              className={cn(
                "flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all",
                showCalDone ? "border-green-500/50 bg-green-50 text-green-700" : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              <div className={cn("w-2 h-2 rounded-full shrink-0", showCalDone ? "bg-green-500" : "bg-muted-foreground/40")} />
              Pokaż wykonane
            </button>
            <button
              onClick={() => setShowCalCanceled(v => !v)}
              className={cn(
                "flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all",
                showCalCanceled ? "border-destructive/50 bg-destructive/5 text-destructive" : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              <div className={cn("w-2 h-2 rounded-full shrink-0", showCalCanceled ? "bg-destructive/60" : "bg-muted-foreground/40")} />
              Pokaż anulowane
            </button>
          </div>
        )}
      </div>
      )}

      {/* LIST VIEW */}
      {viewMode === "list" && (
        <div className="space-y-1">
          {activities.length === 0 ? (
            <Card className="border-border/50">
              <CardContent className="py-12 text-center text-muted-foreground">
                {(() => { const I = getActivityCfg("task").icon; return <I className="mx-auto mb-2 h-8 w-8" />; })()}
                Brak działań w tej kategorii
              </CardContent>
            </Card>
          ) : (
            <div className="border border-border rounded-lg overflow-hidden">
               <div className="hidden md:grid grid-cols-[32px_32px_1fr_1fr_1fr_100px_80px_130px_100px] gap-2 px-3 py-2 bg-muted/50 text-xs font-medium text-muted-foreground border-b border-border">
                <span></span>
                <span></span>
                <span>Temat</span>
                <span>Klient</span>
                <span>Szansa</span>
                <span>Właściciel</span>
                <span>Priorytet</span>
                <span>Termin</span>
                <span>Realizacja</span>
              </div>
              {activities.map(a => {
                const cfg = getTypeConfig(a.activity_type);
                const Icon = cfg.icon;
                const isOverdue = a.due_date && a.status === "open" && a.due_date < todayKey;
                const prio = getPriorityConfig(a.priority);
                const isDone = a.status === "done";
                const isCanceled = a.status === "canceled";
                return (
                  <div key={a.id} className={cn(
                    "grid grid-cols-[32px_1fr] md:grid-cols-[32px_32px_1fr_1fr_1fr_100px_80px_130px_100px] gap-2 px-3 py-2 border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors items-center cursor-pointer",
                    isDone && "opacity-60",
                    isCanceled && "opacity-40",
                    isOverdue && "bg-destructive/5"
                  )}
                  onClick={() => {
                    const isChecklist = a.activity_type === "checklist_task" || a.metadata?.template_checklist_id || /^checklist/i.test(a.title || "");
                    if (isChecklist) {
                      setChecklistActivity(a);
                    } else {
                      setEditingActivity({ ...a });
                    }
                  }}
                  >
                    <div className="flex items-center justify-center">
                      <Icon className={cn("h-4 w-4", cfg.color)} />
                    </div>
                    <div className="hidden md:flex items-center justify-center gap-1">
                      {/* Checkbox: open <-> done. X button: -> canceled */}
                      {!isCanceled && (
                        <Checkbox
                          checked={isDone}
                          onCheckedChange={(c) => toggleDone(a.id, !!c)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      )}
                      {!isDone && !isCanceled && (
                        <button
                          className="text-muted-foreground hover:text-destructive transition-colors ml-0.5"
                          title="Anuluj działanie"
                          onClick={(e) => { e.stopPropagation(); handleCancel(a.id); }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="md:hidden">
                          {!isCanceled && (
                            <Checkbox
                              checked={isDone}
                              onCheckedChange={(c) => toggleDone(a.id, !!c)}
                              onClick={(e) => e.stopPropagation()}
                            />
                          )}
                        </span>
                        {/* done: no line-through; canceled: line-through */}
                        <span className={cn("text-sm font-medium truncate", isCanceled && "line-through")}>{a.title}</span>
                        {isDone && <Badge variant="secondary" className="text-[10px] shrink-0 bg-green-100 text-green-700 border-green-300">✓ Wykonane</Badge>}
                        {isCanceled && <Badge variant="outline" className="text-[10px] shrink-0 text-muted-foreground">Anulowane</Badge>}
                      </div>
                      {(() => {
                        const isChecklist = a.activity_type === "checklist_task" || a.metadata?.template_checklist_id || /^checklist/i.test(a.title || "");
                        const progress = checklistProgress[a.id];
                        if (isChecklist && progress) {
                          return <p className="text-xs text-emerald-600 mt-0.5">{progress.done}/{progress.total} wymaganych</p>;
                        }
                        return null;
                      })()}
                      {/* Outcome label */}
                      {a.outcome && (
                        <p className="text-xs text-muted-foreground mt-0.5 italic">
                          {getOutcomeLabel(a.outcome) ?? a.outcome}
                          {a.outcome_note && ` · ${a.outcome_note}`}
                        </p>
                      )}
                      {a.description && !a.outcome && <p className="text-xs text-muted-foreground truncate mt-0.5">{a.description}</p>}
                      <div className="flex items-center gap-2 mt-1 md:hidden flex-wrap">
                        {(a.client?.name || (a.deal as any)?.clients?.name) && <Badge variant="outline" className="text-[10px]">{a.client?.name || (a.deal as any)?.clients?.name}</Badge>}
                        <span className={cn("text-[10px] flex items-center gap-0.5", prio.textClass)}><span className={cn("h-1.5 w-1.5 rounded-full inline-block", prio.dotClass)} />{prio.label}</span>
                        {a.due_date && (
                          <span className={cn("text-[10px]", isOverdue ? "text-destructive font-medium" : "text-muted-foreground")}>
                            {new Date(a.due_date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                            {a.due_time && ` ${a.due_time.slice(0, 5)}`}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="hidden md:block min-w-0">
                      {(a.client?.name || (a.deal as any)?.clients?.name) ? (
                        <span className="text-sm truncate">{a.client?.name || (a.deal as any)?.clients?.name}</span>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </div>
                    <div className="hidden md:block min-w-0">
                      {a.deal?.title ? (
                        <span className="text-sm truncate">{a.deal.title}</span>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </div>
                    <div className="hidden md:block min-w-0">
                      {a.assignee_type === "group" && !a.claimed_by_user_id ? (
                        <div className="flex items-center gap-1">
                          <Badge variant="outline" className="text-[9px]">{userGroups.find(g => g.id === a.assignee_group_id)?.name || "Grupa"}</Badge>
                          <Button variant="outline" size="sm" className="h-5 text-[10px] px-1.5 gap-0.5" onClick={(e) => { e.stopPropagation(); handleClaimActivity(a.id); }}>
                            <Hand className="h-2.5 w-2.5" /> Przejmij
                          </Button>
                        </div>
                      ) : a.assignee_type === "company" && !a.claimed_by_user_id ? (
                        <div className="flex items-center gap-1">
                          <Badge variant="outline" className="text-[9px]">Firma</Badge>
                          <Button variant="outline" size="sm" className="h-5 text-[10px] px-1.5 gap-0.5" onClick={(e) => { e.stopPropagation(); handleClaimActivity(a.id); }}>
                            <Hand className="h-2.5 w-2.5" /> Przejmij
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground truncate">{getProfileName(a.assigned_to)}</span>
                      )}
                    </div>
                    <div className="hidden md:block">
                      <span className={cn("text-xs flex items-center gap-1", prio.textClass)}>
                        <span className={cn("h-2 w-2 rounded-full", prio.dotClass)} />
                        {prio.label}
                      </span>
                    </div>
                    <div className="hidden md:block">
                      {a.due_date ? (
                        <span className={cn("text-sm", isOverdue ? "text-destructive font-medium" : "text-muted-foreground")}>
                          {new Date(a.due_date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                          {a.due_time && ` ${a.due_time.slice(0, 5)}`}
                        </span>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </div>
                    <div className="hidden md:block">
                      {isDone && a.completed_at ? (
                        <span className="text-xs text-success">
                          {new Date(a.completed_at).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                          {` ${new Date(a.completed_at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}`}
                        </span>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CALENDAR VIEW with Drag & Drop */}
      {viewMode === "calendar" && (
        <>
          <div className="flex items-center gap-2 mb-2">
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={prevWeek}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="sm" className="text-xs" onClick={goToday}>Dzisiaj</Button>
            <Button variant="outline" size="icon" className="h-7 w-7" onClick={nextWeek}><ChevronRight className="h-4 w-4" /></Button>
            <span className="text-sm font-medium ml-2">
              {calWeekDates[0].toLocaleDateString("pl-PL", { day: "numeric", month: "short" })} – {calWeekDates[6].toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" })}
            </span>
          </div>
          <div className="border border-border rounded-lg overflow-hidden">
            {/* Day headers */}
            <div className="grid grid-cols-[50px_repeat(7,1fr)] border-b border-border bg-muted/30">
              <div className="border-r border-border" />
              {calWeekDates.map((d, i) => {
                const key = formatDateKey(d);
                const isToday = key === todayKey;
                return (
                  <div key={i} className={cn("px-2 py-2 text-center border-r border-border last:border-r-0", isToday && "bg-primary/10")}>
                    <div className="text-xs text-muted-foreground uppercase">{DAY_NAMES[i]}</div>
                    <div className={cn("text-sm font-medium", isToday && "text-primary")}>
                      {isToday ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs">{d.getDate()}</span>
                      ) : d.getDate()}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Time grid */}
            <div className="grid grid-cols-[50px_repeat(7,1fr)] max-h-[600px] overflow-y-auto">
              {Array.from({ length: 14 }, (_, hi) => {
                const hour = hi + 7; // 7:00 - 20:00
                return (
                  <div key={hour} className="contents">
                    <div className="border-r border-b border-border text-[10px] text-muted-foreground text-right pr-1 pt-0.5 h-[60px]">
                      {String(hour).padStart(2, "0")}:00
                    </div>
                    {calWeekDates.map((d, di) => {
                      const dateKey = formatDateKey(d);
                      const isToday = dateKey === todayKey;
                      const slotActivities = (calGrouped[dateKey] || []).filter(a => {
                        if (!a.due_time) return hour === 7;
                        const h = parseInt(a.due_time.slice(0, 2), 10);
                        return h === hour;
                      });

                      return (
                        <div
                          key={di}
                          className={cn(
                            "border-r border-b border-border last:border-r-0 relative",
                            isToday && "bg-primary/5",
                            "min-h-[60px]"
                          )}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const actId = e.dataTransfer.getData("text/plain");
                            if (!actId) return;
                            // Calculate time from vertical position within the cell
                            const rect = e.currentTarget.getBoundingClientRect();
                            const relY = e.clientY - rect.top;
                            const fraction = Math.max(0, Math.min(1, relY / rect.height));
                            const minutes = Math.round(fraction * 60 / 15) * 15;
                            const snapMin = minutes >= 60 ? 45 : minutes;
                            const newTime = `${String(hour).padStart(2, "0")}:${String(snapMin).padStart(2, "0")}`;
                            handleDragDrop(actId, dateKey, newTime);
                          }}
                        >
                          {/* 15-min grid lines */}
                          <div className="absolute inset-0 pointer-events-none">
                            <div className="absolute w-full top-1/4 border-t border-border/30" />
                            <div className="absolute w-full top-1/2 border-t border-border/50" />
                            <div className="absolute w-full top-3/4 border-t border-border/30" />
                          </div>
                          <div className="relative z-10 p-0.5 space-y-0.5">
                              {slotActivities.map(a => {
                              const cfg = getTypeConfig(a.activity_type);
                              const Icon = cfg.icon;
                              const isActivityDone = a.status === "done";
                              const isActivityCanceled = a.status === "canceled";
                              const isOverdue = a.due_date && a.status === "open" && a.due_date < todayKey;
                              const isDraggableActivity = a.status === "open";
                              return (
                                <div
                                  key={a.id}
                                  draggable={isDraggableActivity}
                                  onDragStart={(e) => {
                                    if (!isDraggableActivity) { e.preventDefault(); return; }
                                    e.dataTransfer.setData("text/plain", a.id);
                                    e.dataTransfer.effectAllowed = "move";
                                    setDraggedId(a.id);
                                  }}
                                  onDragEnd={() => setDraggedId(null)}
                                  className={cn(
                                    "flex items-start gap-1 px-1.5 py-0.5 rounded text-xs hover:bg-muted/80 transition-colors border border-transparent select-none",
                                    isDraggableActivity && "cursor-grab active:cursor-grabbing",
                                    isActivityDone && "opacity-60 bg-muted/30",
                                    isActivityCanceled && "opacity-40 bg-muted/20",
                                    !isActivityDone && !isActivityCanceled && "bg-accent/50",
                                    isOverdue && "border-destructive/30 bg-destructive/5",
                                    (a.priority === "urgent" || a.priority === "high") && !isActivityDone && !isActivityCanceled && "border-l-2 border-l-destructive",
                                    draggedId === a.id && "opacity-50 ring-2 ring-primary"
                                  )}
                                  onClick={() => setEditingActivity({ ...a })}
                                >
                                  <Icon className={cn("h-3 w-3 shrink-0 mt-0.5", cfg.color)} />
                                  <div className="min-w-0 flex-1">
                                    {/* canceled: line-through; done: badge only, no line-through */}
                                    <span className={cn("truncate block text-[11px] font-medium", isActivityCanceled && "line-through")}>{a.title}</span>
                                    <div className="flex items-center gap-1">
                                      {a.due_time && <span className="text-[10px] text-muted-foreground">{a.due_time.slice(0, 5)}</span>}
                                      {isActivityDone && <span className="text-[9px] text-green-600">✓</span>}
                                      {isActivityCanceled && <span className="text-[9px] text-destructive">✕</span>}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* TIMELINE VIEW */}
      {viewMode === "timeline" && (
        <ClientsTimeline />
      )}

      {/* EDIT ACTIVITY DIALOG */}
      <Dialog open={!!editingActivity} onOpenChange={() => setEditingActivity(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Szczegóły działania</DialogTitle></DialogHeader>
          {editingActivity && (
            <div className="space-y-4">
              {/* Header with type & title */}
              <div className="flex items-center gap-2 flex-wrap">
                {(() => { const c = getTypeConfig(editingActivity.activity_type); const I = c.icon; return <I className={cn("h-5 w-5", c.color)} />; })()}
                {/* canceled: line-through; done: no line-through + badge */}
                <span className={cn("font-medium text-base", editingActivity.status === "canceled" && "line-through text-muted-foreground")}>{editingActivity.title}</span>
                {editingActivity.status === "done" && <Badge variant="secondary" className="text-[10px] bg-green-100 text-green-700 border border-green-300">✓ Wykonane</Badge>}
                {editingActivity.status === "canceled" && <Badge variant="outline" className="text-[10px] text-muted-foreground">Anulowane</Badge>}
              </div>

              {/* Client & Deal info */}
              {(editingActivity.client?.name || (editingActivity.deal as any)?.clients?.name || editingActivity.deal?.title) && (
                <div className="flex gap-2 flex-wrap text-sm text-muted-foreground">
                  {(editingActivity.client?.name || (editingActivity.deal as any)?.clients?.name) && <span>👤 {editingActivity.client?.name || (editingActivity.deal as any)?.clients?.name}</span>}
                  {editingActivity.deal?.title && <span>💼 {editingActivity.deal.title}</span>}
                </div>
              )}

              {/* Outcome display */}
              {editingActivity.outcome && (
                <div className="rounded-md bg-muted/40 border border-border px-3 py-2 text-sm space-y-0.5">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Wynik</span>
                  <p className="font-medium">{getOutcomeLabel(editingActivity.outcome) ?? editingActivity.outcome}</p>
                  {editingActivity.outcome_note && <p className="text-xs text-muted-foreground">{editingActivity.outcome_note}</p>}
                  {editingActivity.canceled_reason && <p className="text-xs text-muted-foreground">Powód: {editingActivity.canceled_reason}</p>}
                </div>
              )}

              {editingActivity.status === "open" && (
                <div className="flex gap-2">
                  <Button size="sm" className="gap-1.5 flex-1" onClick={handleMarkDone}>
                    <Check className="h-3.5 w-3.5" /> Oznacz jako wykonane
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1.5 flex-1 text-destructive hover:text-destructive" onClick={handleCancelActivity}>
                    <X className="h-3.5 w-3.5" /> Anuluj
                  </Button>
                </div>
              )}
              {(editingActivity.status === "done" || editingActivity.status === "canceled") && (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={handleReopenActivity}>
                  <RotateCcw className="h-3.5 w-3.5" /> Przywróć (otwórz ponownie)
                </Button>
              )}

              <div className="border-t border-border pt-3 space-y-3">
                {/* Reschedule */}
                <div className="flex gap-2">
                  <div className="space-y-1 flex-1">
                    <Label className="text-xs">Przełóż — data</Label>
                    <Input type="date" value={editingActivity.due_date || ""} onChange={e => setEditingActivity(a => a ? { ...a, due_date: e.target.value } : null)} />
                  </div>
                  <div className="space-y-1 w-24">
                    <Label className="text-xs">Godzina</Label>
                    <Input type="time" value={editingActivity.due_time?.slice(0, 5) || ""} onChange={e => setEditingActivity(a => a ? { ...a, due_time: e.target.value } : null)} />
                  </div>
                </div>

                {/* Priority */}
                <div className="space-y-1">
                  <Label className="text-xs">Priorytet</Label>
                  <Select value={editingActivity.priority || "medium"} onValueChange={v => setEditingActivity(a => a ? { ...a, priority: v } : null)}>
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

                {/* Note */}
                <div className="space-y-1">
                  <Label className="text-xs">Notatka</Label>
                  <Textarea
                    value={editingActivity.description || ""}
                    onChange={e => setEditingActivity(a => a ? { ...a, description: e.target.value } : null)}
                    className="min-h-[60px]"
                    placeholder="Dodaj notatkę..."
                  />
                </div>
              </div>

              <div className="flex gap-2 justify-between pt-2 border-t border-border">
                {/* Delete — only creator or admin */}
                {(isAdmin || editingActivity.created_by === user?.id) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                    onClick={handleDeleteActivity}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Usuń
                  </Button>
                )}
                <div className="flex gap-2 ml-auto">
                  <Button variant="outline" onClick={() => setEditingActivity(null)}>Zamknij</Button>
                  <Button onClick={handleUpdateActivity}>Zapisz zmiany</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ADD ACTIVITY DIALOG */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Zaplanuj działanie</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <Input placeholder="Tytuł (opcjonalnie — domyślnie typ)" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="text-base font-medium" />
            <div className="flex gap-1 flex-wrap">
              {MAIN_TYPES.map(t => {
                const Icon = t.icon;
                return (
                  <Button key={t.key} type="button" variant={form.activity_type === t.key ? "default" : "outline"} size="sm" className="gap-1 h-8 text-xs" onClick={() => setForm(f => ({ ...f, activity_type: t.key }))}>
                    <Icon className={cn("h-3.5 w-3.5", form.activity_type !== t.key && t.color)} /> {t.label}
                  </Button>
                );
              })}
            </div>
            <div className="flex gap-2 flex-wrap">
              <div className="space-y-1 flex-1 min-w-[120px]">
                <Label className="text-xs">Data</Label>
                <Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
              </div>
              <div className="space-y-1 w-24">
                <Label className="text-xs">Od</Label>
                <Input type="time" value={form.due_time} onChange={e => setForm(f => ({ ...f, due_time: e.target.value }))} />
              </div>
              <div className="space-y-1 w-24">
                <Label className="text-xs">Do</Label>
                <Input type="time" value={form.end_time} onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))} />
              </div>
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
                    {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name} {p.user_id === user?.id ? "(ja)" : ""}</SelectItem>)}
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
                    {userGroups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex gap-2">
              <div className="space-y-1 flex-1">
                <Label className="text-xs">Widoczność</Label>
                <Select value={form.scope} onValueChange={(v: "my" | "company") => setForm(f => ({ ...f, scope: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="my">Moje</SelectItem>
                    <SelectItem value="company">Firma</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 flex-1">
                <Label className="text-xs">Priorytet</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Niski</SelectItem>
                    <SelectItem value="medium">Normalny</SelectItem>
                    <SelectItem value="high">Wysoki</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notatka</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="min-h-[60px]" placeholder="Dodaj notatkę..." />
            </div>
            <div className="flex gap-2">
              <div className="space-y-1 flex-1">
                <Label className="text-xs">Klient</Label>
                <Select value={form.client_id || "__none__"} onValueChange={v => setForm(f => ({ ...f, client_id: v === "__none__" ? "" : v }))}>
                  <SelectTrigger><SelectValue placeholder="Klient" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Brak</SelectItem>
                    {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1 flex-1">
                <Label className="text-xs">Szansa</Label>
                <Select value={form.deal_id || "__none__"} onValueChange={v => setForm(f => ({ ...f, deal_id: v === "__none__" ? "" : v }))}>
                  <SelectTrigger><SelectValue placeholder="Szansa" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Brak</SelectItem>
                    {deals.filter(d => !form.client_id || d.client_id === form.client_id).map(d => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={form.is_done} onCheckedChange={c => setForm(f => ({ ...f, is_done: !!c }))} />
                Oznacz jako wykonane
              </label>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Anuluj</Button>
                <Button type="submit">Zapisz</Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* OUTCOME MODAL — for call/meeting mark-done */}
      {pendingMarkDoneActivity && (
        <OutcomeModal
          open={outcomeModalOpen}
          onOpenChange={(v) => { if (!v) { setPendingMarkDoneActivity(null); } setOutcomeModalOpen(v); }}
          activityType={pendingMarkDoneActivity.activity_type as "call" | "meeting"}
          onConfirm={handleOutcomeConfirm}
        />
      )}

      {checklistActivity && (
        <ChecklistTaskModal
          open={!!checklistActivity}
          onOpenChange={(v) => { if (!v) setChecklistActivity(null); }}
          activityId={checklistActivity.id}
          dealId={checklistActivity.deal_id}
          clientId={checklistActivity.client_id}
          onComplete={load}
        />
      )}
    </div>
  );
}
