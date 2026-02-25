import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronDown, ChevronUp, Filter, Phone, Users, Mail, CheckSquare, ArrowRight, ExternalLink, Search, X, SlidersHorizontal } from "lucide-react";
import { TIMELINE_EVENT_CONFIG, type TimelineEventType } from "@/utils/timelineLogger";
import { getActivityCfg } from "@/utils/activityConfig";
import { cn } from "@/lib/utils";
import { getOutcomeLabel } from "@/components/activities/OutcomeModal";
import { ActivityDetailDialog } from "@/components/activities/ActivityDetailDialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface TimelineViewProps {
  clientId?: string | null;
  dealId?: string | null;
  mode: "client" | "deal";
  defaultCategory?: string;
}

const FILTER_CATEGORIES = [
  { key: "all", label: "Wszystko" },
  { key: "stages", label: "Etapy" },
  { key: "activities", label: "Działania" },
  { key: "files", label: "Pliki" },
  { key: "notes", label: "Notatki" },
];

const STATUS_FILTERS = [
  { key: "all", label: "Wszystkie" },
  { key: "done", label: "Zakończone" },
  { key: "canceled", label: "Anulowane" },
  { key: "open", label: "Otwarte" },
];

// ── Note type definitions ──
type NoteType = "call" | "email" | "meeting" | "task" | "reaction" | "offer" | "stage" | "realization" | "procurement" | "other";

const NOTE_TYPE_CHIPS: { key: NoteType | "all"; label: string }[] = [
  { key: "all", label: "Wszystkie" },
  { key: "call", label: "Telefon" },
  { key: "email", label: "E-mail" },
  { key: "meeting", label: "Spotkanie" },
  { key: "task", label: "Zadanie" },
  { key: "reaction", label: "Reakcja klienta" },
  { key: "offer", label: "Oferta" },
  { key: "stage", label: "Etap" },
  { key: "realization", label: "Realizacja" },
  { key: "procurement", label: "Towar" },
  { key: "other", label: "Inne" },
];

// Quick chips (5 most common + all)
const QUICK_NOTE_CHIPS: { key: NoteType | "all"; label: string }[] = [
  { key: "all", label: "Wszystkie" },
  { key: "call", label: "Telefon" },
  { key: "email", label: "E-mail" },
  { key: "offer", label: "Oferta" },
  { key: "procurement", label: "Towar" },
  { key: "other", label: "Inne" },
];

const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  call: "Telefon", email: "E-mail", meeting: "Spotkanie", task: "Zadanie",
  reaction: "Reakcja klienta", offer: "Oferta", stage: "Etap",
  realization: "Realizacja", procurement: "Towar", other: "Inne",
};

const NOTE_TYPE_COLORS: Record<NoteType, string> = {
  call: "bg-blue-100 text-blue-700 border-blue-200",
  email: "bg-violet-100 text-violet-700 border-violet-200",
  meeting: "bg-amber-100 text-amber-700 border-amber-200",
  task: "bg-emerald-100 text-emerald-700 border-emerald-200",
  reaction: "bg-pink-100 text-pink-700 border-pink-200",
  offer: "bg-cyan-100 text-cyan-700 border-cyan-200",
  stage: "bg-indigo-100 text-indigo-700 border-indigo-200",
  realization: "bg-orange-100 text-orange-700 border-orange-200",
  procurement: "bg-lime-100 text-lime-700 border-lime-200",
  other: "bg-muted text-muted-foreground border-border",
};

// ── Note origin ──
type NoteOrigin = "manual" | "system";

const NOTE_ORIGIN_CHIPS: { key: NoteOrigin | "all"; label: string }[] = [
  { key: "all", label: "Wszystkie" },
  { key: "manual", label: "Ręczne" },
  { key: "system", label: "Systemowe" },
];

/** Derive note_origin: MANUAL if there's user-written content, SYSTEM otherwise */
function deriveNoteOrigin(item: { kind: string; description?: string | null; outcome_note?: string | null; canceled_note?: string | null; reschedule_note?: string | null; metadata?: Record<string, any> | null }): NoteOrigin {
  if (item.kind === "event") {
    const meta = item.metadata;
    if (item.description?.trim()) return "manual";
    if (meta?.outcome_note?.trim()) return "manual";
    if (meta?.canceled_note?.trim()) return "manual";
    if (meta?.reschedule_note?.trim()) return "manual";
    if (meta?.supplier_note?.trim()) return "manual";
    return "system";
  }
  if (item.description?.trim()) return "manual";
  if (item.outcome_note?.trim()) return "manual";
  if (item.canceled_note?.trim()) return "manual";
  if (item.reschedule_note?.trim()) return "manual";
  return "system";
}

/** Extract the "note text" from an item – null if no textual note content */
function extractNoteText(item: TimelineItem): string | null {
  // Activities: check direct fields
  if (item.kind === "activity") {
    return item.outcome_note?.trim() || item.canceled_note?.trim() || item.reschedule_note?.trim() || item.description?.trim() || null;
  }
  // Events: check description + metadata
  const meta = item.metadata;
  if (item.description?.trim()) return item.description.trim();
  if (meta?.outcome_note?.trim()) return meta.outcome_note;
  if (meta?.canceled_note?.trim()) return meta.canceled_note;
  if (meta?.reschedule_note?.trim()) return meta.reschedule_note;
  if (meta?.supplier_note?.trim()) return meta.supplier_note;
  // System events with a meaningful description-like title (offer_sent, reaction, etc.)
  const systemNoteTypes: string[] = [
    "offer_sent", "offer_accepted", "offer_rejected", "offer_created",
    "realization_status", "deal_stage_changed", "deal_deferred",
  ];
  if (item.event_type && systemNoteTypes.includes(item.event_type)) {
    return item.title || null;
  }
  return null;
}

/** Derive note_type from an event or activity */
function deriveNoteType(item: { kind: string; event_type?: string; activity_type?: string; metadata?: Record<string, any> | null }): NoteType {
  const meta = item.metadata;
  
  // Events
  if (item.kind === "event") {
    const et = item.event_type;
    // note_added events carry activity_type in metadata
    if (et === "note_added") {
      const actType = meta?.activity_type;
      if (actType === "call") return "call";
      if (actType === "email") return "email";
      if (actType === "meeting") return "meeting";
      if (actType === "task") return "task";
      if (meta?.source === "reaction" || meta?.source === "client_reaction") return "reaction";
      if (meta?.source === "offer") return "offer";
      if (meta?.source === "stage") return "stage";
      if (meta?.source === "realization") return "realization";
      if (meta?.source === "procurement") return "procurement";
      return "other";
    }
    // Offer events
    if (et?.startsWith("offer_")) return "offer";
    // Stage events
    if (et === "deal_stage_changed" || et === "deal_deferred" || et === "stage_automation") return "stage";
    // Realization events
    if (et === "realization_status") return "realization";
    return "other";
  }
  
  // Activities
  const at = item.activity_type;
  if (at === "call") return "call";
  if (at === "email") return "email";
  if (at === "meeting") return "meeting";
  if (at === "task") return "task";
  return "other";
}

interface TimelineItem {
  id: string;
  kind: "event" | "activity";
  title: string;
  description?: string | null;
  created_at: string;
  created_by?: string | null;
  event_type?: string;
  category?: string;
  metadata?: Record<string, any> | null;
  icon: string;
  activity_status?: string;
  activity_type?: string;
  is_done?: boolean;
  outcome?: string | null;
  outcome_note?: string | null;
  canceled_reason?: string | null;
  canceled_note?: string | null;
  canceled_by?: string | null;
  reschedule_reason?: string | null;
  reschedule_note?: string | null;
  due_date?: string | null;
  due_time?: string | null;
  note_type?: NoteType;
  note_origin?: NoteOrigin;
}

const CANCELED_BY_LABELS: Record<string, string> = {
  client: "Klient", company: "Firma", other: "Inne"
};

const ACTIVITY_TYPE_ICONS: Record<string, React.ElementType> = {
  call: Phone, meeting: Users, email: Mail, task: CheckSquare,
};

function formatDate(dateStr: string | null | undefined, timeStr?: string | null): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr + (dateStr.length === 10 ? "T12:00:00" : ""));
    const dateFormatted = d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
    const timeFormatted = timeStr ? `, godz. ${timeStr.slice(0, 5)}` : "";
    return dateFormatted + timeFormatted;
  } catch {
    return dateStr;
  }
}

// Determine icon emoji based on event/activity type
function getItemIcon(item: TimelineItem): string {
  if (item.kind === "event") {
    const config = TIMELINE_EVENT_CONFIG[item.event_type as TimelineEventType];
    return config?.icon ?? "📌";
  }
  // activity
  const status = item.activity_status;
  const type = item.activity_type;
  if (status === "canceled") return "🚫";
  if (status === "done") {
    if (type === "call") return "📞";
    if (type === "meeting") return "🤝";
    if (type === "email") return "✉️";
    return "✅";
  }
  if (type === "call") return "📞";
  if (type === "meeting") return "👥";
  if (type === "email") return "✉️";
  return "📋";
}

export default function TimelineView({ clientId, dealId, mode, defaultCategory }: TimelineViewProps) {
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [categoryFilter, setCategoryFilter] = useState(defaultCategory ?? "all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [allUsers, setAllUsers] = useState<{ user_id: string; full_name: string }[]>([]);
  const [activityDialogId, setActivityDialogId] = useState<string | null>(null);
  const [globalSearchInput, setGlobalSearchInput] = useState("");
  const [globalSearchDebounced, setGlobalSearchDebounced] = useState("");

  // Notes sub-tab filters
  const [noteTypeFilter, setNoteTypeFilter] = useState<Set<NoteType>>(new Set());
  const [noteOriginFilter, setNoteOriginFilter] = useState<NoteOrigin | "all">("all");
  const [noteSearchInput, setNoteSearchInput] = useState("");
  const [noteSearchDebounced, setNoteSearchDebounced] = useState("");
  const [noteAuthorFilter, setNoteAuthorFilter] = useState("all");
  const [noteDateFrom, setNoteDateFrom] = useState("");
  const [noteDateTo, setNoteDateTo] = useState("");

  // Debounce search (notes)
  useEffect(() => {
    const timer = setTimeout(() => setNoteSearchDebounced(noteSearchInput), 350);
    return () => clearTimeout(timer);
  }, [noteSearchInput]);

  // Debounce search (global)
  useEffect(() => {
    const timer = setTimeout(() => setGlobalSearchDebounced(globalSearchInput), 350);
    return () => clearTimeout(timer);
  }, [globalSearchInput]);

  const isNotesTab = categoryFilter === "notes";

  const load = async () => {
    setLoading(true);

    let dealIds: string[] = [];
    if (mode === "client" && clientId) {
      const { data: clientDeals } = await supabase.from("deals").select("id").eq("client_id", clientId);
      dealIds = (clientDeals ?? []).map((d: any) => d.id);
    } else if (mode === "deal" && dealId) {
      dealIds = [dealId];
    }

    // ---- Fetch events ----
    let eventsData: any[] = [];
    {
      let query = supabase
        .from("events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);

      if (mode === "client" && clientId) {
        if (dealIds.length > 0) {
          query = query.or(`client_id.eq.${clientId},deal_id.in.(${dealIds.join(",")})`);
        } else {
          query = query.eq("client_id", clientId);
        }
      } else if (mode === "deal" && dealId) {
        query = query.eq("deal_id", dealId);
      }

      if (dateFrom) query = query.gte("created_at", new Date(dateFrom).toISOString());
      if (dateTo) {
        const to = new Date(dateTo); to.setHours(23, 59, 59);
        query = query.lte("created_at", to.toISOString());
      }
      if (userFilter !== "all") query = query.eq("created_by", userFilter);
      const { data } = await query;
      eventsData = data ?? [];
    }

    // ---- Fetch activities ----
    let activitiesData: any[] = [];
    {
      let query = supabase
        .from("activities")
        .select("id, title, description, activity_type, status, is_done, created_at, created_by, client_id, deal_id, due_date, due_time, outcome, outcome_note, canceled_reason, canceled_note, canceled_by, reschedule_reason, reschedule_note")
        .not("activity_type", "in", '("status_change","file_upload","system")')
        .order("created_at", { ascending: false })
        .limit(300);

      if (mode === "client" && clientId) {
        if (dealIds.length > 0) {
          query = query.or(`client_id.eq.${clientId},deal_id.in.(${dealIds.join(",")})`);
        } else {
          query = query.eq("client_id", clientId);
        }
      } else if (mode === "deal" && dealId) {
        query = query.eq("deal_id", dealId);
      }

      if (dateFrom) query = query.gte("created_at", new Date(dateFrom).toISOString());
      if (dateTo) {
        const to = new Date(dateTo); to.setHours(23, 59, 59);
        query = query.lte("created_at", to.toISOString());
      }
      if (userFilter !== "all") query = query.eq("created_by", userFilter);
      const { data } = await query;
      activitiesData = data ?? [];
    }

    // ---- Map events ----
    let eventItems: TimelineItem[] = eventsData.map((e: any) => {
      const config = TIMELINE_EVENT_CONFIG[e.event_type as TimelineEventType];
      const item: TimelineItem = {
        id: `evt-${e.id}`,
        kind: "event" as const,
        title: e.title,
        description: e.description,
        created_at: e.created_at,
        created_by: e.created_by,
        event_type: e.event_type,
        category: config?.category ?? "other",
        metadata: e.metadata as Record<string, any> | null,
        icon: config?.icon ?? "📌",
      };
      item.note_type = deriveNoteType(item);
      item.note_origin = deriveNoteOrigin(item);
      return item;
    });

    // ---- Map activities ----
    const activityCategoryMap: Record<string, string> = {
      file_upload: "files", note: "notes", system: "other", status_change: "other",
    };

    let activityItems: TimelineItem[] = activitiesData.map((a: any) => {
      const actStatus = a.status === "canceled" ? "canceled" : a.is_done ? "done" : "open";
      const category = activityCategoryMap[a.activity_type] ?? "activities";
      const item: TimelineItem = {
        id: `act-${a.id}`,
        kind: "activity" as const,
        title: a.title,
        description: a.description,
        created_at: a.created_at,
        created_by: a.created_by,
        event_type: a.activity_type,
        category,
        metadata: null,
        icon: "📋",
        activity_status: actStatus,
        activity_type: a.activity_type,
        is_done: a.is_done,
        outcome: a.outcome,
        outcome_note: a.outcome_note,
        canceled_reason: a.canceled_reason,
        canceled_note: a.canceled_note,
        canceled_by: a.canceled_by,
        reschedule_reason: a.reschedule_reason,
        reschedule_note: a.reschedule_note,
        due_date: a.due_date,
        due_time: a.due_time,
      };
      item.icon = getItemIcon(item);
      item.note_type = deriveNoteType(item);
      item.note_origin = deriveNoteOrigin(item);
      return item;
    });

    // ---- Merge & sort ----
    let allItems: TimelineItem[] = [...eventItems, ...activityItems];
    allItems.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    // ---- Category filter ----
    if (categoryFilter === "activities") {
      allItems = allItems.filter(item => item.kind === "activity" && item.category === "activities");
    } else if (categoryFilter === "notes") {
      // Notes tab: only items that have actual note content
      allItems = allItems.filter(item => extractNoteText(item) !== null);
    } else if (categoryFilter !== "all") {
      allItems = allItems.filter(item => item.category === categoryFilter);
    }

    // ---- Status filter ----
    if (statusFilter !== "all") {
      allItems = allItems.filter(item => {
        if (item.kind === "event") return true;
        return item.activity_status === statusFilter;
      });
    }

    setItems(allItems);

    const userIds = [...new Set(allItems.map(e => e.created_by).filter(Boolean))] as string[];
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name; });
      setProfiles(map);
    }
    setLoading(false);
  };

  useEffect(() => {
    supabase.from("profiles").select("user_id, full_name").order("full_name").then(({ data }) => {
      setAllUsers(data ?? []);
    });
  }, []);

  useEffect(() => { load(); }, [clientId, dealId, categoryFilter, statusFilter, userFilter, dateFrom, dateTo]);

  // Apply note-specific filters (note type + search) client-side
  const filteredItems = useMemo(() => {
    if (!isNotesTab) return items;
    let result = items;

    // Note type filter
    if (noteTypeFilter.size > 0) {
      result = result.filter(item => item.note_type && noteTypeFilter.has(item.note_type));
    }

    // Note origin filter
    if (noteOriginFilter !== "all") {
      result = result.filter(item => item.note_origin === noteOriginFilter);
    }

    // Author filter (notes-specific)
    if (noteAuthorFilter !== "all") {
      result = result.filter(item => item.created_by === noteAuthorFilter);
    }

    // Date range filter (notes-specific)
    if (noteDateFrom) {
      const from = new Date(noteDateFrom).getTime();
      result = result.filter(item => new Date(item.created_at).getTime() >= from);
    }
    if (noteDateTo) {
      const to = new Date(noteDateTo);
      to.setHours(23, 59, 59);
      result = result.filter(item => new Date(item.created_at).getTime() <= to.getTime());
    }

    // Search filter
    if (noteSearchDebounced.trim()) {
      const q = noteSearchDebounced.toLowerCase();
      result = result.filter(item => {
        const title = item.title?.toLowerCase() ?? "";
        const desc = item.description?.toLowerCase() ?? "";
        const outcomeNote = item.outcome_note?.toLowerCase() ?? "";
        const canceledNote = item.canceled_note?.toLowerCase() ?? "";
        const rescheduleNote = item.reschedule_note?.toLowerCase() ?? "";
        const metaOutcomeNote = (item.metadata?.outcome_note ?? "").toString().toLowerCase();
        const metaCanceledNote = (item.metadata?.canceled_note ?? "").toString().toLowerCase();
        return title.includes(q) || desc.includes(q) || outcomeNote.includes(q) ||
          canceledNote.includes(q) || rescheduleNote.includes(q) ||
          metaOutcomeNote.includes(q) || metaCanceledNote.includes(q);
      });
    }

    return result;
  }, [items, isNotesTab, noteTypeFilter, noteOriginFilter, noteAuthorFilter, noteDateFrom, noteDateTo, noteSearchDebounced]);

  const toggleNoteType = (key: NoteType | "all") => {
    if (key === "all") {
      setNoteTypeFilter(new Set());
    } else {
      setNoteTypeFilter(prev => {
        const next = new Set(prev);
        if (next.has(key)) next.delete(key); else next.add(key);
        return next;
      });
    }
  };

  const hasActiveNoteFilters = noteTypeFilter.size > 0 || noteSearchInput.trim().length > 0 || noteOriginFilter !== "all" || noteAuthorFilter !== "all" || noteDateFrom || noteDateTo;
  const hasAdvancedNoteFilters = noteTypeFilter.size > 0 || noteAuthorFilter !== "all" || noteDateFrom || noteDateTo;
  const advancedFilterCount = (noteTypeFilter.size > 0 ? 1 : 0) + (noteAuthorFilter !== "all" ? 1 : 0) + ((noteDateFrom || noteDateTo) ? 1 : 0);

  const clearNoteFilters = () => {
    setNoteTypeFilter(new Set());
    setNoteOriginFilter("all");
    setNoteSearchInput("");
    setNoteAuthorFilter("all");
    setNoteDateFrom("");
    setNoteDateTo("");
  };

  const toggleExpand = (id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const getActorName = (userId: string | null | undefined) => {
    if (!userId) return "System";
    return profiles[userId] || "Użytkownik";
  };

  const displayItems = useMemo(() => {
    let result = isNotesTab ? filteredItems : items;
    if (!isNotesTab && globalSearchDebounced.trim()) {
      const q = globalSearchDebounced.toLowerCase();
      result = result.filter(item => {
        const title = item.title?.toLowerCase() ?? "";
        const desc = item.description?.toLowerCase() ?? "";
        const outcomeNote = item.outcome_note?.toLowerCase() ?? "";
        const canceledNote = item.canceled_note?.toLowerCase() ?? "";
        const rescheduleNote = item.reschedule_note?.toLowerCase() ?? "";
        const metaStr = item.metadata ? JSON.stringify(item.metadata).toLowerCase() : "";
        return title.includes(q) || desc.includes(q) || outcomeNote.includes(q) ||
          canceledNote.includes(q) || rescheduleNote.includes(q) || metaStr.includes(q);
      });
    }
    return result;
  }, [items, filteredItems, isNotesTab, globalSearchDebounced]);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie osi czasu...</p>;

  return (
    <div className="space-y-3">
      {/* Category filter bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1 flex-wrap">
          {FILTER_CATEGORIES.map(f => (
            <Button
              key={f.key}
              variant={categoryFilter === f.key ? "default" : "outline"}
              size="sm"
              className="h-7 text-xs"
              onClick={() => setCategoryFilter(f.key)}
            >
              {f.label}
            </Button>
          ))}
        </div>
        <Button
          variant="ghost" size="sm" className="h-7 text-xs gap-1"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="h-3 w-3" /> Filtry
        </Button>
      </div>

      {/* Status filter */}
      <div className="flex gap-1 flex-wrap">
        {STATUS_FILTERS.map(f => (
          <Button
            key={f.key}
            variant={statusFilter === f.key ? "secondary" : "ghost"}
            size="sm"
            className="h-6 text-[11px] px-2"
            onClick={() => setStatusFilter(f.key)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      {/* ── Notes-specific filters ── */}
      {isNotesTab && (
        <div className="space-y-2">
          {/* Row 1: Search + Origin toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-[220px]">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input
                placeholder="Szukaj notatek…"
                value={noteSearchInput}
                onChange={e => setNoteSearchInput(e.target.value)}
                className="h-7 text-xs pl-7 pr-7"
              />
              {noteSearchInput && (
                <button
                  onClick={() => setNoteSearchInput("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-0.5 border border-border/50 rounded-md p-0.5">
              {NOTE_ORIGIN_CHIPS.map(chip => {
                const isActive = noteOriginFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    className={cn(
                      "px-2 py-0.5 rounded text-[11px] font-medium transition-colors flex items-center gap-1",
                      isActive
                        ? "bg-foreground/10 text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                    onClick={() => setNoteOriginFilter(chip.key as NoteOrigin | "all")}
                  >
                    {chip.key === "manual" && <span className="inline-block h-1.5 w-1.5 rounded-full bg-foreground" />}
                    {chip.key === "system" && <span className="inline-block h-1.5 w-1.5 rounded-full border border-muted-foreground" />}
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Quick type chips + Advanced Filters popover */}
          <div className="flex items-center gap-1 flex-wrap">
            {QUICK_NOTE_CHIPS.map(chip => {
              const isAll = chip.key === "all";
              const isActive = isAll
                ? noteTypeFilter.size === 0
                : noteTypeFilter.has(chip.key as NoteType);
              return (
                <button
                  key={chip.key}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors",
                    isActive
                      ? isAll
                        ? "bg-foreground/10 text-foreground border-foreground/20"
                        : NOTE_TYPE_COLORS[chip.key as NoteType] || "bg-muted text-foreground border-border"
                      : "bg-transparent text-muted-foreground border-transparent hover:border-border hover:text-foreground"
                  )}
                  onClick={() => {
                    if (isAll) { setNoteTypeFilter(new Set()); }
                    else { setNoteTypeFilter(new Set([chip.key as NoteType])); }
                  }}
                >
                  {chip.label}
                </button>
              );
            })}

            {/* Advanced Filters popover (full type checkboxes + author + date range) */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className={cn("h-6 text-[11px] px-2 gap-1 ml-auto", hasAdvancedNoteFilters && "text-primary")}
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Filtry
                  {advancedFilterCount > 0 && (
                    <Badge variant="secondary" className="h-4 w-4 p-0 flex items-center justify-center text-[9px] rounded-full">
                      {advancedFilterCount}
                    </Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-4 space-y-4" align="end">
                {/* Full type list (checkboxes) */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-foreground">Typ notatki</label>
                  <div className="grid grid-cols-2 gap-1">
                    {NOTE_TYPE_CHIPS.filter(c => c.key !== "all").map(chip => {
                      const isActive = noteTypeFilter.has(chip.key as NoteType);
                      return (
                        <label key={chip.key} className="flex items-center gap-2 text-xs cursor-pointer hover:bg-muted/50 rounded px-1.5 py-1">
                          <Checkbox
                            checked={isActive}
                            onCheckedChange={() => toggleNoteType(chip.key as NoteType)}
                            className="h-3.5 w-3.5"
                          />
                          <span className={cn(isActive ? "text-foreground font-medium" : "text-muted-foreground")}>{chip.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Author */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Autor</label>
                  <Select value={noteAuthorFilter} onValueChange={setNoteAuthorFilter}>
                    <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Wszyscy</SelectItem>
                      {allUsers.map(u => (
                        <SelectItem key={u.user_id} value={u.user_id}>{u.full_name || "Bez nazwy"}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Date range */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Zakres dat</label>
                  <div className="flex gap-2">
                    <Input type="date" value={noteDateFrom} onChange={e => setNoteDateFrom(e.target.value)} className="h-7 text-xs flex-1" />
                    <Input type="date" value={noteDateTo} onChange={e => setNoteDateTo(e.target.value)} className="h-7 text-xs flex-1" />
                  </div>
                </div>

                {hasActiveNoteFilters && (
                  <Button variant="ghost" size="sm" className="w-full h-7 text-xs text-destructive hover:text-destructive" onClick={clearNoteFilters}>
                    <X className="h-3 w-3 mr-1" /> Wyczyść wszystko
                  </Button>
                )}
              </PopoverContent>
            </Popover>
          </div>

          {/* Results count + clear (only when filters active) */}
          {hasActiveNoteFilters && (
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">
                Wyniki: <span className="font-medium text-foreground">{filteredItems.length}</span>
                {advancedFilterCount > 0 && (
                  <span className="ml-2">· Filtry zaawansowane: {advancedFilterCount}</span>
                )}
              </span>
              <Button variant="ghost" size="sm" className="h-5 text-[10px] px-1.5 text-destructive hover:text-destructive gap-0.5" onClick={clearNoteFilters}>
                <X className="h-2.5 w-2.5" /> Wyczyść
              </Button>
            </div>
          )}
        </div>
      )}

      {showFilters && (
        <div className="flex gap-2 flex-wrap items-end p-3 rounded-lg bg-muted/30 border border-border/50">
          <div className="space-y-1">
            <label className="text-[10px] font-medium text-muted-foreground">Szukaj</label>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input
                placeholder="Wpisz cokolwiek…"
                value={globalSearchInput}
                onChange={e => setGlobalSearchInput(e.target.value)}
                className="h-7 text-xs w-[180px] pl-7 pr-7"
              />
              {globalSearchInput && (
                <button
                  onClick={() => setGlobalSearchInput("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-medium text-muted-foreground">Od daty</label>
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-7 text-xs w-[130px]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-medium text-muted-foreground">Do daty</label>
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-7 text-xs w-[130px]" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-medium text-muted-foreground">Użytkownik</label>
            <Select value={userFilter} onValueChange={setUserFilter}>
              <SelectTrigger className="h-7 w-[150px] text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Wszyscy</SelectItem>
                {allUsers.map(u => (
                  <SelectItem key={u.user_id} value={u.user_id}>{u.full_name || "Bez nazwy"}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {(dateFrom || dateTo || userFilter !== "all" || globalSearchInput) && (
            <Button variant="ghost" size="sm" className="h-7 text-xs"
              onClick={() => { setDateFrom(""); setDateTo(""); setUserFilter("all"); setGlobalSearchInput(""); }}>
              Wyczyść
            </Button>
          )}
        </div>
      )}

      {/* Timeline */}
      {displayItems.length === 0 ? (
        <div className="py-8 text-center space-y-3">
          {isNotesTab ? (
            <>
              <p className="text-sm font-medium text-muted-foreground">Brak notatek</p>
              {hasActiveNoteFilters ? (
                <div className="flex flex-col items-center gap-2">
                  <p className="text-xs text-muted-foreground">Brak wpisów pasujących do filtrów</p>
                  <Button variant="outline" size="sm" className="text-xs" onClick={clearNoteFilters}>
                    Wyczyść filtry
                  </Button>
                  <button className="text-xs text-primary hover:underline" onClick={() => setCategoryFilter("all")}>
                    Pokaż wszystko (Historia)
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Notatki pojawiają się po dodaniu komentarza lub gdy działanie zawiera notatkę (telefon, e-mail, reakcja klienta, towar).
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Brak zdarzeń</p>
          )}
        </div>
      ) : (
        <div className="relative">
          <div className="absolute left-[15px] top-2 bottom-2 w-px bg-border" />
          <div className="space-y-0">
            {displayItems.map(item => {
              const isExpanded = expandedIds.has(item.id);
              const meta = item.metadata;
              const isStageChange = item.event_type === "deal_stage_changed";
              const isPipelineChange = item.event_type === "pipeline_changed";
              const isActivityEvent = item.kind === "event" && (
                item.event_type === "activity_completed" ||
                item.event_type === "activity_canceled" ||
                item.event_type === "activity_updated" ||
                item.event_type === "activity_reopened" ||
                item.event_type === "activity_created"
              );

              // Determine if there are any expandable details
              const hasEventDetails = item.kind === "event" && (item.description || (meta && Object.keys(meta).length > 0));
              const hasActivityDetails = item.kind === "activity" && (
                item.outcome || item.canceled_reason || item.canceled_by ||
                item.reschedule_reason || item.due_date || item.description
              );
              const hasDetails = hasEventDetails || hasActivityDetails;

              // Visual accent based on status/type
              const accentClass = (() => {
                if (isStageChange || isPipelineChange) return "border-primary/40 bg-primary/8";
                if (item.kind === "activity") {
                  if (item.activity_status === "done") return "border-success/40 bg-success/5";
                  if (item.activity_status === "canceled") return "border-muted-foreground/20";
                }
                if (isActivityEvent) {
                  if (meta?.outcome) return "border-success/30";
                  if (item.event_type === "activity_canceled") return "border-destructive/30";
                }
                return "border-border";
              })();

              return (
                <div
                  key={item.id}
                  className={cn(
                    "relative flex gap-3 py-2.5 pl-0",
                    item.kind === "activity" && item.activity_status === "canceled" && "opacity-60",
                    (isStageChange || isPipelineChange) && "py-3",
                  )}
                >
                  {/* Icon dot */}
                  <div className={cn(
                    "relative z-10 flex items-center justify-center rounded-full bg-card border text-sm flex-shrink-0 shadow-sm",
                    isStageChange || isPipelineChange ? "h-9 w-9" : "h-7 w-7",
                    accentClass,
                  )}>
                    {getItemIcon(item)}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 pt-0.5">
                    {/* Title row */}
                    <div className="flex items-start gap-2 flex-wrap">
                      <span className={cn(
                        "font-medium leading-snug",
                        isStageChange || isPipelineChange ? "text-sm" : "text-xs",
                        item.kind === "activity" && item.activity_status === "canceled" && "line-through text-muted-foreground",
                      )}>
                        {isNotesTab ? (() => {
                          const nt = item.note_type;
                          const prefix = nt ? (NOTE_TYPE_LABELS[nt] + ": ") : "";
                          return prefix + (item.title || "Notatka");
                        })() : item.title}
                      </span>

                      {/* Stage change arrows */}
                      {(isStageChange || isPipelineChange) && meta?.from_stage && meta?.to_stage && (
                        <div className="flex items-center gap-1 flex-wrap">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0">{meta.from_stage}</Badge>
                          <ArrowRight className="h-3 w-3 text-muted-foreground" />
                          <Badge className="text-[10px] px-1.5 py-0 bg-primary text-primary-foreground">{meta.to_stage}</Badge>
                        </div>
                      )}

                      {/* Activity status badge */}
                      {item.kind === "activity" && (() => {
                        const cfg = getActivityCfg(item.activity_type ?? "");
                        const Icon = ACTIVITY_TYPE_ICONS[item.activity_type ?? ""] ?? cfg.icon;
                        if (item.activity_status === "done") return (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-success/10 text-success border-success/30 gap-1 flex items-center">
                            <Icon className="h-2.5 w-2.5" /> {cfg.label} · ✓ Wykonane
                          </Badge>
                        );
                        if (item.activity_status === "canceled") return (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground gap-1 flex items-center">
                            <Icon className="h-2.5 w-2.5" /> {cfg.label} · Anulowane
                          </Badge>
                        );
                        return (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-1 flex items-center">
                            <Icon className={cn("h-2.5 w-2.5", cfg.color)} /> {cfg.label} · Otwarte
                          </Badge>
                        );
                      })()}

                      {/* Event activity type badge from metadata */}
                      {isActivityEvent && meta?.activity_type_label && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">
                          {meta.activity_type_label}
                        </Badge>
                      )}
                      {/* Note source badge for note_added from activities */}
                      {item.event_type === "note_added" && meta?.activity_type_label && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">
                          {meta.activity_type_label}
                        </Badge>
                      )}

                      {/* Note type + origin badge (shown in Notes tab) */}
                      {isNotesTab && item.note_type && (
                        <>
                          <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 border", NOTE_TYPE_COLORS[item.note_type])}>
                            {NOTE_TYPE_LABELS[item.note_type]}
                          </Badge>
                          <TooltipProvider delayDuration={200}>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex items-center gap-1">
                                  <span className={cn(
                                    "inline-block h-2 w-2 rounded-full border shrink-0",
                                    item.note_origin === "manual"
                                      ? "bg-foreground border-foreground"
                                      : "bg-transparent border-muted-foreground"
                                  )} />
                                  <span className="text-[9px] text-muted-foreground">
                                    {item.note_origin === "manual" ? "Ręczne" : "System"}
                                  </span>
                                </span>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="text-xs">
                                {item.note_origin === "system" ? "Wpis wygenerowany automatycznie" : "Wpis dodany ręcznie"}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </>
                      )}
                    </div>

                    {/* Quick summary line (below title, before details) */}
                    {(() => {
                      const parts: string[] = [];
                      // For event: show outcome label or key info from metadata
                      if (isActivityEvent && meta) {
                        if (meta.outcome_label) parts.push(meta.outcome_label);
                        if (meta.original_due_date) parts.push(`Termin był: ${formatDate(meta.original_due_date, meta.original_due_time)}`);
                        if (meta.new_due_date) parts.push(`Nowy: ${formatDate(meta.new_due_date, meta.new_due_time)}`);
                      }
                      // For activity: show outcome
                      if (item.kind === "activity") {
                        const ol = getOutcomeLabel(item.outcome);
                        if (ol) parts.push(ol);
                        if (item.due_date) parts.push(`Termin: ${formatDate(item.due_date, item.due_time)}`);
                      }
                      if (parts.length === 0) return null;
                      return (
                        <p className="text-[11px] text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                          {parts.map((p, i) => (
                            <span key={i} className="flex items-center gap-0.5">
                              {i > 0 && <span className="text-border">·</span>}
                              {p}
                            </span>
                          ))}
                        </p>
                      );
                    })()}

                    {/* Note preview (in Notes tab) - 2 lines, prominent */}
                    {isNotesTab && (() => {
                      const noteText = extractNoteText(item);
                      if (!noteText) return null;
                      const preview = noteText.length > 200 ? noteText.slice(0, 200) + "…" : noteText;
                      return (
                        <p className="text-xs text-foreground/70 mt-1 line-clamp-2 leading-relaxed bg-muted/40 rounded px-2 py-1.5 border border-border/50">
                          {preview}
                        </p>
                      );
                    })()}

                    {/* Expandable details */}
                    {hasDetails && (
                      <Collapsible open={isExpanded} onOpenChange={() => toggleExpand(item.id)}>
                        <CollapsibleTrigger asChild>
                          <button className="text-[11px] text-primary hover:underline flex items-center gap-0.5 mt-0.5">
                            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            {isExpanded ? "Zwiń" : "Szczegóły"}
                          </button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="mt-1.5 space-y-1 text-[11px] pl-2 border-l-2 border-border ml-0.5">

                            {/* ── EVENT details (from metadata) ── */}
                            {item.kind === "event" && meta && (
                              <>
                                {meta.activity_type_label && (
                                  <DetailRow label="Typ" value={meta.activity_type_label} />
                                )}
                                {meta.original_due_date && (
                                  <DetailRow label="Termin był" value={formatDate(meta.original_due_date, meta.original_due_time)} />
                                )}
                                {meta.outcome_label && (
                                  <DetailRow label="Wynik" value={meta.outcome_label} className="font-medium text-success" />
                                )}
                                {meta.outcome_note && (
                                  <DetailRow label="Notatka" value={meta.outcome_note} italic />
                                )}
                                {meta.canceled_by_label && (
                                  <DetailRow label="Odwołał" value={meta.canceled_by_label} className="text-destructive/80" />
                                )}
                                {meta.canceled_reason && (
                                  <DetailRow label="Powód" value={meta.canceled_reason} />
                                )}
                                {meta.canceled_note && (
                                  <DetailRow label="Notatka" value={meta.canceled_note} italic />
                                )}
                                {meta.reschedule_reason && (
                                  <DetailRow label="Przełożono" value={meta.reschedule_reason} />
                                )}
                                {meta.reschedule_note && (
                                  <DetailRow label="Notatka" value={meta.reschedule_note} italic />
                                )}
                                {meta.new_due_date && (
                                  <DetailRow label="Nowy termin" value={formatDate(meta.new_due_date, meta.new_due_time)} className="font-medium text-primary" />
                                )}
                                {meta.due_date && !meta.original_due_date && !meta.new_due_date && (
                                  <DetailRow label="Termin" value={formatDate(meta.due_date, meta.due_time)} />
                                )}
                                {meta.from_pipeline && meta.to_pipeline && (
                                  <div className="flex gap-1.5 items-center">
                                    <span className="font-medium text-foreground/70 w-20 shrink-0">Lejek:</span>
                                    <span>{meta.from_pipeline}</span>
                                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                                    <span className="font-medium text-primary">{meta.to_pipeline}</span>
                                  </div>
                                )}
                                {/* fallback description */}
                                {item.description && !meta.outcome_label && !meta.canceled_reason && (
                                  <DetailRow label="Opis" value={item.description} />
                                )}
                                {/* Link to open activity for note_added events */}
                                {item.event_type === "note_added" && meta.activity_id && (
                                  <button
                                    className="text-[11px] text-primary hover:underline flex items-center gap-1 mt-1"
                                    onClick={() => setActivityDialogId(meta.activity_id)}
                                  >
                                    <ExternalLink className="h-3 w-3" /> Otwórz działanie
                                  </button>
                                )}
                              </>
                            )}

                            {/* ── EVENT with no metadata, just description ── */}
                            {item.kind === "event" && !meta && item.description && (
                              <p className="text-xs text-muted-foreground whitespace-pre-line">{item.description}</p>
                            )}

                            {/* ── ACTIVITY details ── */}
                            {item.kind === "activity" && (
                              <>
                                {item.due_date && (
                                  <DetailRow label="Termin" value={formatDate(item.due_date, item.due_time)} />
                                )}
                                {item.outcome && (
                                  <DetailRow label="Wynik" value={getOutcomeLabel(item.outcome) ?? item.outcome}
                                    className={item.activity_status === "done" ? "font-medium text-success" : "text-muted-foreground"} />
                                )}
                                {item.outcome_note && (
                                  <DetailRow label="Notatka" value={item.outcome_note} italic />
                                )}
                                {item.canceled_by && (
                                  <DetailRow label="Odwołał" value={CANCELED_BY_LABELS[item.canceled_by] ?? item.canceled_by}
                                    className="text-destructive/80" />
                                )}
                                {item.canceled_reason && (
                                  <DetailRow label="Powód" value={item.canceled_reason} />
                                )}
                                {item.canceled_note && (
                                  <DetailRow label="Notatka" value={item.canceled_note} italic />
                                )}
                                {item.reschedule_reason && (
                                  <DetailRow label="Przełożono" value={item.reschedule_reason} />
                                )}
                                {item.reschedule_note && (
                                  <DetailRow label="Notatka" value={item.reschedule_note} italic />
                                )}
                                {item.description && !item.outcome && !item.canceled_reason && (
                                  <DetailRow label="Opis" value={item.description} />
                                )}
                              </>
                            )}

                            {/* Notes tab: full note + related entity + navigate */}
                            {isNotesTab && (() => {
                              const noteText = extractNoteText(item);
                              const relatedType = item.note_type ? NOTE_TYPE_LABELS[item.note_type] : null;
                              const relatedEntity = item.kind === "activity" ? "Działanie" : (item.event_type === "note_added" ? "Komentarz" : "Zdarzenie");
                              return (
                                <>
                                  {noteText && (
                                    <div className="space-y-1">
                                      <span className="font-medium text-foreground/60 text-[10px] uppercase tracking-wide">Pełna treść</span>
                                      <p className="text-xs text-foreground/80 whitespace-pre-line bg-muted/30 rounded px-2 py-1.5">{noteText}</p>
                                    </div>
                                  )}
                                  {relatedType && (
                                    <DetailRow label="Powiązane z" value={`${relatedEntity} (${relatedType})`} />
                                  )}
                                  <button
                                    className="text-[11px] text-primary hover:underline flex items-center gap-1 mt-1"
                                    onClick={() => {
                                      setCategoryFilter("all");
                                      setExpandedIds(new Set([item.id]));
                                    }}
                                  >
                                    <ExternalLink className="h-3 w-3" /> Przejdź do zdarzenia w Historii → Wszystko
                                  </button>
                                </>
                              );
                            })()}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    )}

                    {/* Timestamp + author */}
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
                      <span>
                        {new Date(item.created_at).toLocaleString("pl-PL", {
                          day: "2-digit", month: "2-digit", year: "numeric",
                          hour: "2-digit", minute: "2-digit",
                        })}
                      </span>
                      <span>•</span>
                      <span>{getActorName(item.created_by)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Activity detail dialog for note_added links */}
      {activityDialogId && (
        <ActivityDetailDialog
          event={{ id: activityDialogId } as any}
          open={!!activityDialogId}
          onOpenChange={(open) => { if (!open) setActivityDialogId(null); }}
          onActionComplete={load}
        />
      )}
    </div>
  );
}

// ── Reusable detail row ───────────────────────────────────────────────────────
function DetailRow({
  label, value, className, italic
}: { label: string; value: string; className?: string; italic?: boolean }) {
  return (
    <div className="flex gap-1.5">
      <span className="font-medium text-foreground/60 w-20 shrink-0">{label}:</span>
      <span className={cn(italic && "italic", "text-muted-foreground", className)}>{value}</span>
    </div>
  );
}
