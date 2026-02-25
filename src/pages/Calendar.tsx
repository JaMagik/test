import { useEffect, useState, useMemo, useCallback, useRef, DragEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Phone, Mail, MapPin, Clock, CheckSquare, Eye, GripVertical } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/contexts/AuthContext";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { ActivityDetailDialog } from "@/components/activities/ActivityDetailDialog";

const DAYS_PL = ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Ndz"];
const DAYS_FULL_PL = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
const MONTHS_PL = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];

type ViewMode = "month" | "week" | "day";

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time?: string;
  type: string;
  color: string;
  clientName?: string;
  description?: string;
  dealId?: string;
  clientId?: string;
  activityType?: string;
  status?: string;
  isActivity?: boolean;
  /** The raw activity ID (without suffix) for DB updates */
  activityId?: string;
}

const EVENT_COLORS: Record<string, string> = {
  next_action: "#3b82f6",
  created: "#10b981",
  custom: "#f59e0b",
  activity_call: "#8b5cf6",
  activity_email: "#ec4899",
  activity_visit: "#14b8a6",
  activity_note: "#6b7280",
  activity_meeting: "#8b5cf6",
  activity_task: "#f97316",
  activity_deadline: "#ef4444",
  activity_lunch: "#f59e0b",
  activity_measurement: "#14b8a6",
  activity_offer_preparation: "#6366f1",
  activity_follow_up: "#0ea5e9",
  activity_contract_preparation: "#a855f7",
  activity_invoice_issue: "#84cc16",
  task: "#f97316",
  ticket_visit: "#ef4444",
};

const EVENT_LABELS: Record<string, string> = {
  next_action: "Następny krok",
  created: "Utworzono szansę",
  custom: "Pole daty",
  activity_call: "Telefon",
  activity_email: "E-mail",
  activity_visit: "Spotkanie",
  activity_note: "Notatka",
  activity_meeting: "Spotkanie",
  activity_task: "Zadanie",
  activity_deadline: "Deadline",
  activity_lunch: "Lunch",
  activity_measurement: "Pomiar",
  activity_offer_preparation: "Przygotowanie oferty",
  activity_follow_up: "Follow-up",
  activity_contract_preparation: "Przygotowanie umowy",
  activity_invoice_issue: "Wystawienie faktury",
  task: "Zadanie",
  ticket_visit: "Wizyta serwisowa",
};

const EVENT_ICONS: Record<string, React.ReactNode> = {
  activity_call: <Phone className="h-3 w-3" />,
  activity_email: <Mail className="h-3 w-3" />,
  activity_visit: <MapPin className="h-3 w-3" />,
  activity_note: <Eye className="h-3 w-3" />,
  activity_meeting: <MapPin className="h-3 w-3" />,
  task: <CheckSquare className="h-3 w-3" />,
  next_action: <Clock className="h-3 w-3" />,
};

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7:00 - 21:00

function snapTo15(minutes: number): string {
  const snapped = Math.round(minutes / 15) * 15;
  const h = Math.floor(snapped / 60);
  const m = snapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export default function CalendarPage() {
  const isMobile = useIsMobile();
  const { user } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>(isMobile ? "day" : "month");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayDialogOpen, setDayDialogOpen] = useState(false);
  const [draggedEvent, setDraggedEvent] = useState<CalendarEvent | null>(null);
  const [activityModalEvent, setActivityModalEvent] = useState<CalendarEvent | null>(null);
  const [filters, setFilters] = useState<Record<string, boolean>>(() => {
    const defaults: Record<string, boolean> = {};
    Object.keys(EVENT_LABELS).forEach(k => defaults[k] = true);
    return defaults;
  });
  const [showDone, setShowDone] = useState(false);
  const [showCanceled, setShowCanceled] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const dayOfMonth = currentDate.getDate();

  const loadEvents = useCallback(async () => {
    let startDate: string, endDate: string;
    if (viewMode === "month") {
      startDate = new Date(year, month, 1).toISOString().split("T")[0];
      endDate = new Date(year, month + 1, 0).toISOString().split("T")[0];
    } else if (viewMode === "week") {
      const dayOfWeek = (currentDate.getDay() + 6) % 7;
      const weekStart = new Date(currentDate);
      weekStart.setDate(currentDate.getDate() - dayOfWeek);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      startDate = weekStart.toISOString().split("T")[0];
      endDate = weekEnd.toISOString().split("T")[0];
    } else {
      startDate = currentDate.toISOString().split("T")[0];
      endDate = startDate;
    }

    const [dealsRes, customValuesRes, activitiesRes, tasksRes, ticketsRes] = await Promise.all([
      supabase.from("deals").select("id, title, next_action_date, created_at, clients(name)").or(
        `next_action_date.gte.${startDate},next_action_date.lte.${endDate},created_at.gte.${startDate}T00:00:00,created_at.lte.${endDate}T23:59:59`
      ),
      supabase.from("deal_custom_field_values")
        .select("deal_id, value, field_id, deal_custom_field_definitions:field_id(name, field_type)"),
      supabase.from("activities").select("id, title, description, activity_type, due_date, due_time, status, client_id, deal_id, clients(name)")
        .not("due_date", "is", null)
        .gte("due_date", startDate)
        .lte("due_date", endDate)
        .order("due_date", { ascending: true }),
      supabase.from("tasks").select("id, title, description, due_date, is_completed")
        .not("due_date", "is", null)
        .gte("due_date", startDate)
        .lte("due_date", endDate)
        .order("due_date"),
      supabase.from("service_tickets").select("id, title, visit_date, client_id, clients(name)")
        .not("visit_date", "is", null)
        .gte("visit_date", startDate)
        .lte("visit_date", endDate),
    ]);

    const evts: CalendarEvent[] = [];
    const deals = (dealsRes.data ?? []) as any[];

    deals.forEach(d => {
      if (d.next_action_date && d.next_action_date >= startDate && d.next_action_date <= endDate) {
        evts.push({
          id: d.id + "-na", title: d.title, date: d.next_action_date,
          type: "next_action", color: EVENT_COLORS.next_action,
          clientName: d.clients?.name, dealId: d.id,
        });
      }
      const createdDate = d.created_at?.split("T")[0];
      if (createdDate && createdDate >= startDate && createdDate <= endDate) {
        evts.push({
          id: d.id + "-cr", title: d.title, date: createdDate,
          type: "created", color: EVENT_COLORS.created,
          clientName: d.clients?.name, dealId: d.id,
          time: d.created_at?.split("T")[1]?.substring(0, 5),
        });
      }
    });

    (customValuesRes.data ?? []).forEach((cv: any) => {
      const def = cv.deal_custom_field_definitions;
      if (def?.field_type === "date" && cv.value && cv.value >= startDate && cv.value <= endDate) {
        evts.push({
          id: cv.deal_id + "-cf-" + cv.field_id, title: def.name, date: cv.value,
          type: "custom", color: EVENT_COLORS.custom,
        });
      }
    });

    (activitiesRes.data ?? []).forEach((a: any) => {
      const typeKey = `activity_${a.activity_type}`;
      evts.push({
        id: a.id,
        activityId: a.id,
        title: a.title,
        date: a.due_date,
        time: a.due_time?.substring(0, 5) || undefined,
        type: EVENT_COLORS[typeKey] ? typeKey : "activity_note",
        color: EVENT_COLORS[typeKey] || EVENT_COLORS.activity_note,
        clientName: a.clients?.name,
        clientId: a.client_id,
        description: a.description,
        activityType: a.activity_type,
        dealId: a.deal_id,
        status: a.status,
        isActivity: true,
      });
    });

    (tasksRes.data ?? []).forEach((t: any) => {
      evts.push({
        id: t.id + "-task", title: t.title, date: t.due_date,
        type: "task", color: t.is_completed ? "#9ca3af" : EVENT_COLORS.task,
        description: t.description,
      });
    });

    (ticketsRes.data ?? []).forEach((t: any) => {
      evts.push({
        id: t.id + "-ticket", title: t.title, date: t.visit_date,
        type: "ticket_visit", color: EVENT_COLORS.ticket_visit,
        clientName: t.clients?.name,
      });
    });

    setEvents(evts);
  }, [year, month, dayOfMonth, viewMode, currentDate]);

  useEffect(() => { loadEvents(); }, [loadEvents]);

  const filteredEvents = events.filter(e => {
    if (filters[e.type] === false) return false;
    if (e.isActivity) {
      if (e.status === "done") return showDone;
      if (e.status === "canceled") return showCanceled;
    }
    return true;
  });

  const getEventsForDay = (dateStr: string) => filteredEvents.filter(e => e.date === dateStr);

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const formatDateStr = (day: number, m?: number, y?: number) =>
    `${y ?? year}-${String((m ?? month) + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const navigate = (dir: -1 | 1) => {
    const d = new Date(currentDate);
    if (viewMode === "month") d.setMonth(d.getMonth() + dir);
    else if (viewMode === "week") d.setDate(d.getDate() + dir * 7);
    else d.setDate(d.getDate() + dir);
    setCurrentDate(d);
  };

  const openDayDialog = (dateStr: string) => {
    setSelectedDay(dateStr);
    setDayDialogOpen(true);
  };

  const headerLabel = useMemo(() => {
    if (viewMode === "month") return `${MONTHS_PL[month]} ${year}`;
    if (viewMode === "day") {
      const dow = (currentDate.getDay() + 6) % 7;
      return `${DAYS_FULL_PL[dow]}, ${dayOfMonth} ${MONTHS_PL[month]} ${year}`;
    }
    const dayOfWeek = (currentDate.getDay() + 6) % 7;
    const weekStart = new Date(currentDate);
    weekStart.setDate(currentDate.getDate() - dayOfWeek);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    const fmt = (d: Date) => `${d.getDate()} ${MONTHS_PL[d.getMonth()].substring(0, 3)}`;
    return `${fmt(weekStart)} – ${fmt(weekEnd)} ${weekEnd.getFullYear()}`;
  }, [viewMode, currentDate, month, year, dayOfMonth]);

  const weekDays = useMemo(() => {
    const dayOfWeek = (currentDate.getDay() + 6) % 7;
    const weekStart = new Date(currentDate);
    weekStart.setDate(currentDate.getDate() - dayOfWeek);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      return {
        date: d,
        dateStr: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
        dayName: DAYS_PL[i],
        dayNum: d.getDate(),
        isToday: d.toDateString() === today.toDateString(),
      };
    });
  }, [currentDate]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDayOfWeek = (firstDay.getDay() + 6) % 7;
    const days: (number | null)[] = [];
    for (let i = 0; i < startDayOfWeek; i++) days.push(null);
    for (let d = 1; d <= lastDay.getDate(); d++) days.push(d);
    while (days.length % 7 !== 0) days.push(null);
    return days;
  }, [year, month]);

  // ====== DRAG & DROP HANDLERS ======
  const handleDragStart = useCallback((e: DragEvent, evt: CalendarEvent) => {
    if (!evt.isActivity || evt.status !== "open") {
      e.preventDefault();
      return;
    }
    setDraggedEvent(evt);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", evt.id);
    // Make drag image semi-transparent
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "0.5";
    }
  }, []);

  const handleDragEnd = useCallback((e: DragEvent) => {
    if (e.currentTarget instanceof HTMLElement) {
      e.currentTarget.style.opacity = "1";
    }
    setDraggedEvent(null);
  }, []);

  const handleDropOnDate = useCallback(async (newDate: string, newTime?: string) => {
    if (!draggedEvent || !draggedEvent.activityId) return;

    const oldDate = draggedEvent.date;
    const oldTime = draggedEvent.time || null;
    const finalTime = newTime || oldTime || "09:00";

    // No change
    if (oldDate === newDate && (oldTime || "09:00") === finalTime) {
      setDraggedEvent(null);
      return;
    }

    const updateData: any = { due_date: newDate, due_time: finalTime };

    const { error } = await supabase
      .from("activities")
      .update(updateData)
      .eq("id", draggedEvent.activityId);

    if (error) {
      toast({ title: "Błąd", description: "Nie udało się zmienić terminu.", variant: "destructive" });
      setDraggedEvent(null);
      return;
    }

    // Format for display
    const fmtOld = `${oldDate} ${oldTime || "brak godziny"}`;
    const fmtNew = `${newDate} ${finalTime}`;

    // Log timeline event
    logTimelineEvent({
      eventType: "activity_updated",
      title: "Zmieniono termin działania",
      description: `${fmtOld} → ${fmtNew}`,
      clientId: draggedEvent.clientId || null,
      dealId: draggedEvent.dealId || null,
      entityType: "activity",
      entityId: draggedEvent.activityId,
      userId: user?.id || null,
      metadata: { old_date: oldDate, old_time: oldTime, new_date: newDate, new_time: finalTime },
    });

    toast({ title: "Zmieniono termin działania", description: `${fmtOld} → ${fmtNew}` });

    setDraggedEvent(null);
    loadEvents();
  }, [draggedEvent, user, loadEvents]);

  const handleDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const activeFilterKeys = Object.keys(EVENT_LABELS).filter(k => filters[k] !== false);

  const handleEventClick = useCallback((evt: CalendarEvent) => {
    if (evt.isActivity) {
      setActivityModalEvent(evt);
    }
  }, []);

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <CalendarIcon className="h-5 w-5 sm:h-6 sm:w-6" /> Kalendarz
        </h1>
        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg border border-border overflow-hidden text-xs">
            {(["day", "week", "month"] as ViewMode[]).map(v => (
              <button
                key={v}
                onClick={() => setViewMode(v)}
                className={`px-2.5 py-1.5 transition-colors ${viewMode === v ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
              >
                {v === "day" ? "Dzień" : v === "week" ? "Tydzień" : "Miesiąc"}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" className="text-xs" onClick={() => setCurrentDate(new Date())}>Dziś</Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-semibold text-sm min-w-[120px] sm:min-w-[200px] text-center">{headerLabel}</span>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-1.5 flex-wrap items-center">
        {Object.entries(EVENT_LABELS).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilters(f => ({ ...f, [key]: !f[key] }))}
            className={`flex items-center gap-1 text-[10px] sm:text-xs px-2 py-1 rounded-full border transition-all ${
              filters[key] !== false ? "border-primary/30 bg-primary/5" : "border-border opacity-40"
            }`}
          >
            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: EVENT_COLORS[key] }} />
            <span className="hidden sm:inline">{label}</span>
            <span className="sm:hidden">{label.split(" ")[0]}</span>
          </button>
        ))}

        {/* Status toggles separator */}
        <div className="w-px h-5 bg-border/50 mx-1" />

        {/* Pokaż wykonane */}
        <button
          onClick={() => setShowDone(v => !v)}
          className={`flex items-center gap-1.5 text-[10px] sm:text-xs px-2.5 py-1 rounded-full border transition-all ${
            showDone ? "border-green-500/50 bg-green-50 text-green-700" : "border-border text-muted-foreground hover:bg-muted"
          }`}
        >
          <div className={`w-2 h-2 rounded-full shrink-0 ${showDone ? "bg-green-500" : "bg-muted-foreground/40"}`} />
          <span>Wykonane</span>
        </button>

        {/* Pokaż anulowane */}
        <button
          onClick={() => setShowCanceled(v => !v)}
          className={`flex items-center gap-1.5 text-[10px] sm:text-xs px-2.5 py-1 rounded-full border transition-all ${
            showCanceled ? "border-destructive/50 bg-destructive/5 text-destructive" : "border-border text-muted-foreground hover:bg-muted"
          }`}
        >
          <div className={`w-2 h-2 rounded-full shrink-0 ${showCanceled ? "bg-destructive/60" : "bg-muted-foreground/40"}`} />
          <span>Anulowane</span>
        </button>
      </div>

      {/* Calendar Views */}
      {viewMode === "month" && <MonthView
        calendarDays={calendarDays}
        getEventsForDay={(day) => getEventsForDay(formatDateStr(day))}
        todayStr={todayStr}
        formatDateStr={formatDateStr}
        year={year}
        month={month}
        onDayClick={(day) => openDayDialog(formatDateStr(day))}
        isMobile={isMobile}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
        onDropOnDate={(day) => handleDropOnDate(formatDateStr(day))}
        draggedEvent={draggedEvent}
        onEventClick={handleEventClick}
      />}

      {viewMode === "week" && <WeekView
        weekDays={weekDays}
        getEventsForDay={getEventsForDay}
        onDayClick={(dateStr) => openDayDialog(dateStr)}
        isMobile={isMobile}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
        onDropOnCell={(dateStr, hour, offsetY, cellHeight) => {
          const minutes = hour * 60 + Math.round((offsetY / cellHeight) * 60);
          handleDropOnDate(dateStr, snapTo15(minutes));
        }}
        draggedEvent={draggedEvent}
        onEventClick={handleEventClick}
      />}

      {viewMode === "day" && <DayView
        dateStr={`${year}-${String(month + 1).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`}
        events={getEventsForDay(`${year}-${String(month + 1).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`)}
        isToday={todayStr === `${year}-${String(month + 1).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
        onDropOnHour={(hour, offsetY, cellHeight) => {
          const minutes = hour * 60 + Math.round((offsetY / cellHeight) * 60);
          const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`;
          handleDropOnDate(dateStr, snapTo15(minutes));
        }}
        draggedEvent={draggedEvent}
        onEventClick={handleEventClick}
      />}

      {/* Day detail dialog */}
      <DayDetailDialog
        open={dayDialogOpen}
        onOpenChange={setDayDialogOpen}
        dateStr={selectedDay}
        events={selectedDay ? getEventsForDay(selectedDay) : []}
        onEventClick={handleEventClick}
      />

      {/* Activity detail dialog */}
      <ActivityDetailDialog
        event={activityModalEvent}
        open={!!activityModalEvent}
        onOpenChange={(o) => { if (!o) setActivityModalEvent(null); }}
        onActionComplete={loadEvents}
        userId={user?.id}
      />
    </div>
  );
}

/* ===================== DRAGGABLE EVENT CHIP ===================== */
function DraggableEventChip({
  evt, onDragStart, onDragEnd, onClick, children, className, style,
}: {
  evt: CalendarEvent;
  onDragStart: (e: DragEvent, evt: CalendarEvent) => void;
  onDragEnd: (e: DragEvent) => void;
  onClick?: (evt: CalendarEvent) => void;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const isDraggable = evt.isActivity && evt.status === "open";
  const isDone = evt.status === "done";
  const isCanceled = evt.status === "canceled";
  // done: opacity-60, no line-through; canceled: opacity-40 + line-through
  const opacityClass = isDone ? "opacity-60" : isCanceled ? "opacity-40" : "";
  return (
    <div
      draggable={isDraggable}
      onDragStart={(e) => onDragStart(e, evt)}
      onDragEnd={onDragEnd}
      onClick={(e) => { if (onClick) { e.stopPropagation(); onClick(evt); } }}
      className={`${className || ""} ${isDraggable ? "cursor-grab active:cursor-grabbing" : ""} ${opacityClass} ${onClick ? "cursor-pointer" : ""}`}
      style={style}
      title={`${evt.title}${evt.clientName ? ` - ${evt.clientName}` : ""}${isDraggable ? "\n(przeciągnij aby zmienić termin)" : ""}`}
    >
      {isDraggable && <GripVertical className="h-3 w-3 inline-block mr-0.5 opacity-40 shrink-0" />}
      {/* canceled: line-through; done: NO line-through */}
      <span style={isCanceled ? { textDecoration: "line-through" } : undefined}>
        {children}
      </span>
    </div>
  );
}

/* ===================== MONTH VIEW ===================== */
function MonthView({ calendarDays, getEventsForDay, todayStr, formatDateStr, year, month, onDayClick, isMobile, onDragStart, onDragEnd, onDragOver, onDropOnDate, draggedEvent, onEventClick }: {
  calendarDays: (number | null)[];
  getEventsForDay: (day: number) => CalendarEvent[];
  todayStr: string;
  formatDateStr: (day: number) => string;
  year: number; month: number;
  onDayClick: (day: number) => void;
  isMobile: boolean;
  onDragStart: (e: DragEvent, evt: CalendarEvent) => void;
  onDragEnd: (e: DragEvent) => void;
  onDragOver: (e: DragEvent) => void;
  onDropOnDate: (day: number) => void;
  draggedEvent: CalendarEvent | null;
  onEventClick?: (evt: CalendarEvent) => void;
}) {
  const maxEvents = isMobile ? 2 : 3;
  const [dragOverDay, setDragOverDay] = useState<number | null>(null);

  return (
    <Card className="border-border/50 overflow-hidden">
      <CardContent className="p-0">
        <div className="grid grid-cols-7">
          {DAYS_PL.map(d => (
            <div key={d} className="text-center text-[10px] sm:text-xs font-semibold text-muted-foreground py-1.5 sm:py-2 border-b border-border/30">
              {isMobile ? d.charAt(0) : d}
            </div>
          ))}
          {calendarDays.map((day, i) => {
            const dayEvents = day ? getEventsForDay(day) : [];
            const dateStr = day ? formatDateStr(day) : "";
            const isToday = dateStr === todayStr;
            const isDragOver = draggedEvent && day === dragOverDay;
            return (
              <div
                key={i}
                onClick={() => day && onDayClick(day)}
                onDragOver={(e) => {
                  if (day) {
                    onDragOver(e);
                    setDragOverDay(day);
                  }
                }}
                onDragLeave={() => setDragOverDay(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverDay(null);
                  if (day) onDropOnDate(day);
                }}
                className={`min-h-[60px] sm:min-h-[100px] border-b border-r border-border/20 p-0.5 sm:p-1 cursor-pointer hover:bg-muted/50 transition-colors ${
                  day === null ? "bg-muted/30 cursor-default" : ""
                } ${isToday ? "bg-primary/5" : ""} ${isDragOver ? "bg-primary/10 ring-2 ring-primary/30 ring-inset" : ""}`}
              >
                {day && (
                  <>
                    <span className={`text-[10px] sm:text-xs font-medium inline-flex items-center justify-center ${
                      isToday ? "bg-primary text-primary-foreground rounded-full w-5 h-5 sm:w-6 sm:h-6" : "text-muted-foreground"
                    }`}>
                      {day}
                    </span>
                    <div className="space-y-0.5 mt-0.5">
                      {dayEvents.slice(0, maxEvents).map(evt => (
                        <DraggableEventChip
                          key={evt.id}
                          evt={evt}
                          onDragStart={onDragStart}
                          onDragEnd={onDragEnd}
                          onClick={onEventClick}
                          className="text-[8px] sm:text-[10px] px-1 sm:px-1.5 py-0.5 rounded truncate text-white flex items-center gap-0.5"
                          style={{ backgroundColor: evt.color }}
                        >
                          {!isMobile && EVENT_ICONS[evt.type]}
                          <span className="truncate">{evt.clientName || evt.title}</span>
                        </DraggableEventChip>
                      ))}
                      {dayEvents.length > maxEvents && (
                        <span className="text-[8px] sm:text-[10px] text-muted-foreground pl-0.5">+{dayEvents.length - maxEvents}</span>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

/* ===================== WEEK VIEW ===================== */
function WeekView({ weekDays, getEventsForDay, onDayClick, isMobile, onDragStart, onDragEnd, onDragOver, onDropOnCell, draggedEvent, onEventClick }: {
  weekDays: { date: Date; dateStr: string; dayName: string; dayNum: number; isToday: boolean }[];
  getEventsForDay: (dateStr: string) => CalendarEvent[];
  onDayClick: (dateStr: string) => void;
  isMobile: boolean;
  onDragStart: (e: DragEvent, evt: CalendarEvent) => void;
  onDragEnd: (e: DragEvent) => void;
  onDragOver: (e: DragEvent) => void;
  onDropOnCell: (dateStr: string, hour: number, offsetY: number, cellHeight: number) => void;
  draggedEvent: CalendarEvent | null;
  onEventClick?: (evt: CalendarEvent) => void;
}) {
  const [dragOverCell, setDragOverCell] = useState<string | null>(null);

  return (
    <Card className="border-border/50 overflow-hidden">
      <CardContent className="p-0">
        {/* Header */}
        <div className="grid grid-cols-[auto_1fr] sm:grid-cols-[50px_1fr] border-b border-border/30">
          <div className="w-8 sm:w-[50px]" />
          <div className="grid grid-cols-7">
            {weekDays.map(wd => (
              <div
                key={wd.dateStr}
                className={`text-center py-2 sm:py-3 cursor-pointer hover:bg-muted/50 transition-colors ${wd.isToday ? "bg-primary/5" : ""}`}
                onClick={() => onDayClick(wd.dateStr)}
              >
                <div className="text-[10px] sm:text-xs text-muted-foreground">{wd.dayName}</div>
                <div className={`text-sm sm:text-lg font-bold mt-0.5 inline-flex items-center justify-center ${
                  wd.isToday ? "bg-primary text-primary-foreground rounded-full w-7 h-7 sm:w-8 sm:h-8" : ""
                }`}>
                  {wd.dayNum}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Time grid */}
        <div className="relative">
          {HOURS.map(hour => (
            <div key={hour} className="grid grid-cols-[auto_1fr] sm:grid-cols-[50px_1fr]">
              <div className="text-[10px] sm:text-xs text-muted-foreground text-right pr-1 sm:pr-2 py-1 w-8 sm:w-[50px]">
                {hour}:00
              </div>
              <div className="grid grid-cols-7 border-t border-border/10">
                {weekDays.map(wd => {
                  const dayEvts = getEventsForDay(wd.dateStr);
                  const hourEvts = dayEvts.filter(e => {
                    if (!e.time) return hour === 9;
                    return parseInt(e.time.split(":")[0]) === hour;
                  });
                  const cellKey = `${wd.dateStr}-${hour}`;
                  const isDragOver = draggedEvent && dragOverCell === cellKey;
                  return (
                    <div
                      key={cellKey}
                      onDragOver={(e) => {
                        onDragOver(e);
                        setDragOverCell(cellKey);
                      }}
                      onDragLeave={() => setDragOverCell(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverCell(null);
                        const rect = e.currentTarget.getBoundingClientRect();
                        const offsetY = e.clientY - rect.top;
                        onDropOnCell(wd.dateStr, hour, offsetY, rect.height);
                      }}
                      className={`min-h-[32px] sm:min-h-[40px] border-r border-border/10 p-0.5 ${
                        wd.isToday ? "bg-primary/[0.02]" : ""
                      } ${isDragOver ? "bg-primary/10" : ""}`}
                    >
                      {hourEvts.map(evt => (
                        <DraggableEventChip
                          key={evt.id}
                          evt={evt}
                          onDragStart={onDragStart}
                          onDragEnd={onDragEnd}
                          onClick={onEventClick}
                          className="text-[8px] sm:text-[10px] px-1 py-0.5 rounded text-white truncate mb-0.5 flex items-center"
                          style={{ backgroundColor: evt.color }}
                        >
                          <span className="truncate">
                            {isMobile ? (EVENT_ICONS[evt.type] || "•") : (evt.clientName || evt.title)}
                          </span>
                        </DraggableEventChip>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ===================== DAY VIEW ===================== */
function DayView({ dateStr, events, isToday, onDragStart, onDragEnd, onDragOver, onDropOnHour, draggedEvent, onEventClick }: {
  dateStr: string;
  events: CalendarEvent[];
  isToday: boolean;
  onDragStart: (e: DragEvent, evt: CalendarEvent) => void;
  onDragEnd: (e: DragEvent) => void;
  onDragOver: (e: DragEvent) => void;
  onDropOnHour: (hour: number, offsetY: number, cellHeight: number) => void;
  draggedEvent: CalendarEvent | null;
  onEventClick?: (evt: CalendarEvent) => void;
}) {
  const eventsWithTime = events.filter(e => e.time).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const eventsWithoutTime = events.filter(e => !e.time);
  const [dragOverHour, setDragOverHour] = useState<number | null>(null);

  return (
    <div className="space-y-3">
      {/* All-day / no-time events */}
      {eventsWithoutTime.length > 0 && (
        <Card className="border-border/50">
          <CardContent className="p-3">
            <div className="text-xs font-semibold text-muted-foreground mb-2">Cały dzień / bez godziny</div>
            <div className="space-y-1.5">
              {eventsWithoutTime.map(evt => (
                <DraggableEventRow key={evt.id} event={evt} onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={onEventClick} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Time-based view */}
      <Card className="border-border/50">
        <CardContent className="p-0">
          {HOURS.map(hour => {
            const hourEvts = eventsWithTime.filter(e => e.time && parseInt(e.time.split(":")[0]) === hour);
            const nowHour = new Date().getHours();
            const isCurrentHour = isToday && hour === nowHour;
            const isDragOver = draggedEvent && dragOverHour === hour;
            return (
              <div
                key={hour}
                onDragOver={(e) => {
                  onDragOver(e);
                  setDragOverHour(hour);
                }}
                onDragLeave={() => setDragOverHour(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverHour(null);
                  const rect = e.currentTarget.getBoundingClientRect();
                  const offsetY = e.clientY - rect.top;
                  onDropOnHour(hour, offsetY, rect.height);
                }}
                className={`flex border-b border-border/10 min-h-[48px] ${
                  isCurrentHour ? "bg-primary/5" : ""
                } ${isDragOver ? "bg-primary/10" : ""}`}
              >
                <div className="w-14 sm:w-16 text-xs sm:text-sm text-muted-foreground text-right pr-2 py-2 shrink-0 font-mono">
                  {hour}:00
                </div>
                <div className="flex-1 border-l border-border/20 p-1 space-y-1">
                  {hourEvts.map(evt => (
                    <DraggableEventRow key={evt.id} event={evt} showTime onDragStart={onDragStart} onDragEnd={onDragEnd} onClick={onEventClick} />
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {events.length === 0 && (
        <div className="text-center py-12 text-muted-foreground text-sm">
          Brak wydarzeń na ten dzień
        </div>
      )}
    </div>
  );
}

/* ===================== DRAGGABLE EVENT ROW ===================== */
function DraggableEventRow({ event, showTime, onDragStart, onDragEnd, onClick }: {
  event: CalendarEvent;
  showTime?: boolean;
  onDragStart: (e: DragEvent, evt: CalendarEvent) => void;
  onDragEnd: (e: DragEvent) => void;
  onClick?: (evt: CalendarEvent) => void;
}) {
  const isDraggable = event.isActivity && event.status === "open";
  const isDone = event.status === "done";
  const isCanceled = event.status === "canceled";
  const opacityClass = isDone ? "opacity-60" : isCanceled ? "opacity-40" : "";
  return (
    <div
      draggable={isDraggable}
      onDragStart={(e) => onDragStart(e, event)}
      onDragEnd={onDragEnd}
      onClick={() => onClick?.(event)}
      className={`flex items-start gap-2 p-1.5 rounded-lg hover:bg-muted/50 transition-colors ${
        isDraggable ? "cursor-grab active:cursor-grabbing" : ""
      } ${opacityClass} ${onClick ? "cursor-pointer" : ""}`}
    >
      {isDraggable && <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0 mt-0.5" />}
      <div className="w-1 h-full min-h-[24px] rounded-full shrink-0 mt-0.5" style={{ backgroundColor: event.color }} />
      <div className="flex items-center gap-1.5 shrink-0 text-muted-foreground mt-0.5">
        {EVENT_ICONS[event.type] || <div className="w-3 h-3 rounded-full" style={{ backgroundColor: event.color }} />}
      </div>
      <div className="flex-1 min-w-0">
        {/* canceled: line-through; done: no line-through */}
        <div className={`text-sm font-medium truncate ${isCanceled ? "line-through" : ""}`}>{event.title}</div>
        <div className="flex items-center gap-2 text-[10px] sm:text-xs text-muted-foreground">
          {showTime && event.time && <span>{event.time}</span>}
          {event.clientName && <span>{event.clientName}</span>}
          {isDone && <Badge variant="outline" className="text-[9px] px-1 py-0 border-green-500 text-green-600">✓ Wykonane</Badge>}
          {isCanceled && <Badge variant="outline" className="text-[9px] px-1 py-0 border-destructive/50 text-destructive">Anulowane</Badge>}
          {!isDone && !isCanceled && (
            <Badge variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: event.color, color: event.color }}>
              {EVENT_LABELS[event.type] || event.type}
            </Badge>
          )}
        </div>
        {event.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{event.description}</p>}
      </div>
    </div>
  );
}

/* ===================== EVENT ROW (non-draggable, for dialog) ===================== */
function EventRow({ event, showTime, onClick }: { event: CalendarEvent; showTime?: boolean; onClick?: (evt: CalendarEvent) => void }) {
  return (
    <div onClick={() => onClick?.(event)} className={`flex items-start gap-2 p-1.5 rounded-lg hover:bg-muted/50 transition-colors ${onClick ? "cursor-pointer" : ""}`}>
      <div className="w-1 h-full min-h-[24px] rounded-full shrink-0 mt-0.5" style={{ backgroundColor: event.color }} />
      <div className="flex items-center gap-1.5 shrink-0 text-muted-foreground mt-0.5">
        {EVENT_ICONS[event.type] || <div className="w-3 h-3 rounded-full" style={{ backgroundColor: event.color }} />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{event.title}</div>
        <div className="flex items-center gap-2 text-[10px] sm:text-xs text-muted-foreground">
          {showTime && event.time && <span>{event.time}</span>}
          {event.clientName && <span>{event.clientName}</span>}
          <Badge variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: event.color, color: event.color }}>
            {EVENT_LABELS[event.type] || event.type}
          </Badge>
        </div>
        {event.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{event.description}</p>}
      </div>
    </div>
  );
}

/* ===================== DAY DETAIL DIALOG ===================== */
function DayDetailDialog({ open, onOpenChange, dateStr, events, onEventClick }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dateStr: string | null;
  events: CalendarEvent[];
  onEventClick?: (evt: CalendarEvent) => void;
}) {
  if (!dateStr) return null;

  const d = new Date(dateStr + "T12:00:00");
  const dow = (d.getDay() + 6) % 7;
  const label = `${DAYS_FULL_PL[dow]}, ${d.getDate()} ${MONTHS_PL[d.getMonth()]} ${d.getFullYear()}`;

  const eventsWithTime = events.filter(e => e.time).sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const eventsWithoutTime = events.filter(e => !e.time);
  const allSorted = [...eventsWithoutTime, ...eventsWithTime];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base">{label}</DialogTitle>
        </DialogHeader>
        {allSorted.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm py-6">Brak wydarzeń</p>
        ) : (
          <div className="space-y-1">
            {allSorted.map(evt => (
              <EventRow key={evt.id} event={evt} showTime onClick={onEventClick} />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
