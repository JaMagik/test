import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronLeft, ChevronRight, User, Building2, Phone, Calendar, Plus } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format, addDays, startOfWeek, differenceInDays, isToday, addWeeks } from "date-fns";
import { pl } from "date-fns/locale";
import { toast } from "@/hooks/use-toast";

const ACTIVITY_TYPE_COLORS: Record<string, string> = {
  call: "hsl(var(--primary))",
  meeting: "hsl(var(--success))",
  email: "hsl(var(--info))",
  task: "hsl(var(--warning))",
  deadline: "hsl(var(--destructive))",
  lunch: "hsl(280 67% 60%)",
  note: "hsl(var(--muted-foreground))",
  visit: "hsl(var(--chart-4))",
  system: "hsl(var(--muted-foreground))",
  status_change: "hsl(var(--muted-foreground))",
  file_upload: "hsl(var(--muted-foreground))",
};

const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  call: "Telefon", meeting: "Spotkanie", email: "E-mail", task: "Zadanie",
  deadline: "Termin", lunch: "Lunch", note: "Notatka", visit: "Wizyta",
  system: "System", status_change: "Zmiana statusu", file_upload: "Plik",
};

const ACTIVITY_ICONS: Record<string, string> = {
  call: "📞", meeting: "🤝", email: "✉️", task: "✅", deadline: "⏰",
  lunch: "🍽️", note: "📝", visit: "🏠", system: "⚙️",
  status_change: "🔄", file_upload: "📎",
};

const ACTIVITY_TYPE_OPTIONS = [
  { key: "call", label: "Telefon" },
  { key: "meeting", label: "Spotkanie" },
  { key: "email", label: "E-mail" },
  { key: "task", label: "Zadanie" },
  { key: "deadline", label: "Termin" },
  { key: "lunch", label: "Lunch" },
  { key: "visit", label: "Wizyta" },
  { key: "note", label: "Notatka" },
];

interface TimelineClient {
  id: string;
  name: string;
  client_type: string;
  phone?: string;
}

interface TimelineActivity {
  id: string;
  client_id: string;
  title: string;
  activity_type: string;
  due_date: string;
  due_time: string | null;
  end_time: string | null;
  is_done: boolean;
  deal_id: string | null;
}

const DAY_WIDTH = 120;
const PILL_HEIGHT = 24;
const PILL_GAP = 2;
const ROW_PADDING = 8;
const MIN_ROW_HEIGHT = 40;
const NAME_COL_WIDTH = 220;
const DAYS_TO_SHOW = 14;

export default function ClientsTimeline() {
  const { user } = useAuth();
  const [clients, setClients] = useState<TimelineClient[]>([]);
  const [activities, setActivities] = useState<TimelineActivity[]>([]);
  const [weekOffset, setWeekOffset] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Dialog state for creating new activity
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    activity_type: "call",
    due_date: "",
    due_time: "",
    end_time: "",
    description: "",
    priority: "medium",
    client_id: "",
  });

  // Drag state
  const [dragActivity, setDragActivity] = useState<TimelineActivity | null>(null);
  const [dragOverDay, setDragOverDay] = useState<{ clientId: string; dayIndex: number } | null>(null);

  const startDate = useMemo(() => {
    const base = startOfWeek(new Date(), { weekStartsOn: 1 });
    return addWeeks(base, weekOffset);
  }, [weekOffset]);

  const days = useMemo(() => {
    return Array.from({ length: DAYS_TO_SHOW }, (_, i) => addDays(startDate, i));
  }, [startDate]);

  const endDate = days[days.length - 1];

  const loadData = useCallback(async () => {
    const startStr = format(startDate, "yyyy-MM-dd");
    const endStr = format(endDate, "yyyy-MM-dd");

    const [activitiesRes, clientsRes, dealsRes] = await Promise.all([
      supabase
        .from("activities")
        .select("id, client_id, title, activity_type, due_date, due_time, end_time, is_done, deal_id")
        .gte("due_date", startStr)
        .lte("due_date", endStr)
        .order("due_date")
        .order("due_time"),
      supabase
        .from("clients")
        .select("id, name, client_type")
        .order("name"),
      supabase
        .from("deals")
        .select("id, client_id"),
    ]);

    const rawActs = (activitiesRes.data ?? []) as TimelineActivity[];
    const allClients = (clientsRes.data ?? []) as TimelineClient[];
    const dealClientMap: Record<string, string> = {};
    ((dealsRes.data ?? []) as { id: string; client_id: string }[]).forEach(d => {
      dealClientMap[d.id] = d.client_id;
    });

    // Enrich activities: if no client_id but has deal_id, derive client_id from deal
    const acts: TimelineActivity[] = rawActs
      .filter(a => a.client_id || (a.deal_id && dealClientMap[a.deal_id]))
      .map(a => ({
        ...a,
        client_id: a.client_id ?? dealClientMap[a.deal_id!],
      }));

    const clientIdsWithActivities = new Set(acts.map(a => a.client_id));
    const filteredClients = allClients.filter(c => clientIdsWithActivities.has(c.id));

    if (filteredClients.length > 0) {
      const cIds = filteredClients.map(c => c.id);
      const { data: contacts } = await supabase
        .from("contacts")
        .select("id, client_id")
        .in("client_id", cIds)
        .eq("is_primary", true);
      
      if (contacts && contacts.length > 0) {
        const contactIds = contacts.map(c => c.id);
        const { data: phones } = await supabase
          .from("contact_phones")
          .select("contact_id, phone")
          .in("contact_id", contactIds)
          .limit(100);
        
        const contactClientMap: Record<string, string> = {};
        contacts.forEach(c => { contactClientMap[c.id] = c.client_id; });
        
        const clientPhoneMap: Record<string, string> = {};
        (phones ?? []).forEach(p => {
          const cid = contactClientMap[p.contact_id];
          if (cid && !clientPhoneMap[cid]) clientPhoneMap[cid] = p.phone;
        });

        filteredClients.forEach(c => {
          c.phone = clientPhoneMap[c.id];
        });
      }
    }

    setClients(filteredClients);
    setActivities(acts);
  }, [startDate, endDate]);

  useEffect(() => { loadData(); }, [loadData]);

  const activitiesByClient = useMemo(() => {
    const map: Record<string, TimelineActivity[]> = {};
    activities.forEach(a => {
      if (!map[a.client_id]) map[a.client_id] = [];
      map[a.client_id].push(a);
    });
    return map;
  }, [activities]);

  // Compute max stacked activities per client (for dynamic row height)
  const clientRowHeight = useMemo(() => {
    const heights: Record<string, number> = {};
    clients.forEach(c => {
      const acts = activitiesByClient[c.id] ?? [];
      const countByDay: Record<string, number> = {};
      acts.forEach(a => {
        countByDay[a.due_date] = (countByDay[a.due_date] || 0) + 1;
      });
      const maxStack = Math.max(1, ...Object.values(countByDay));
      heights[c.id] = Math.max(MIN_ROW_HEIGHT, maxStack * (PILL_HEIGHT + PILL_GAP) + ROW_PADDING);
    });
    return heights;
  }, [clients, activitiesByClient]);

  const goToday = () => setWeekOffset(0);

  // --- Click to create ---
  const handleCellClick = (clientId: string, dayIndex: number) => {
    const date = addDays(startDate, dayIndex);
    setForm({
      title: "",
      activity_type: "call",
      due_date: format(date, "yyyy-MM-dd"),
      due_time: "",
      end_time: "",
      description: "",
      priority: "medium",
      client_id: clientId,
    });
    setDialogOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast({ title: "Wpisz temat działania", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("activities").insert({
      title: form.title,
      activity_type: form.activity_type,
      due_date: form.due_date || null,
      due_time: form.due_time || null,
      end_time: form.end_time || null,
      description: form.description || null,
      priority: form.priority,
      client_id: form.client_id || null,
      is_done: false,
      created_by: user?.id,
      assigned_to: user?.id,
    } as any);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Działanie dodane" });
      setDialogOpen(false);
      loadData();
    }
  };

  // --- Drag & Drop ---
  const handleDragStart = (e: React.DragEvent, act: TimelineActivity) => {
    setDragActivity(act);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", act.id);
  };

  const handleDragOver = (e: React.DragEvent, clientId: string, dayIndex: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverDay({ clientId, dayIndex });
  };

  const handleDragLeave = () => {
    setDragOverDay(null);
  };

  const handleDrop = async (e: React.DragEvent, clientId: string, dayIndex: number) => {
    e.preventDefault();
    setDragOverDay(null);
    if (!dragActivity) return;

    const newDate = format(addDays(startDate, dayIndex), "yyyy-MM-dd");
    if (newDate === dragActivity.due_date && clientId === dragActivity.client_id) {
      setDragActivity(null);
      return;
    }

    // Optimistic update
    setActivities(prev => prev.map(a =>
      a.id === dragActivity.id ? { ...a, due_date: newDate, client_id: clientId } : a
    ));

    const { error } = await supabase
      .from("activities")
      .update({ due_date: newDate, client_id: clientId } as any)
      .eq("id", dragActivity.id);

    if (error) {
      toast({ title: "Błąd przenoszenia", description: error.message, variant: "destructive" });
      loadData(); // revert
    } else {
      toast({ title: "Przeniesiono działanie" });
    }
    setDragActivity(null);
  };

  const handleDragEnd = () => {
    setDragActivity(null);
    setDragOverDay(null);
  };

  // Get client name for form
  const formClientName = useMemo(() => {
    return clients.find(c => c.id === form.client_id)?.name ?? "";
  }, [clients, form.client_id]);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-2">
        {/* Navigation */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setWeekOffset(w => w - 1)}>
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={goToday}>
            Dzisiaj
          </Button>
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={() => setWeekOffset(w => w + 1)}>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs text-muted-foreground ml-2">
            {format(startDate, "d MMM", { locale: pl })} – {format(endDate, "d MMM yyyy", { locale: pl })}
          </span>
          <Badge variant="secondary" className="text-[10px] ml-2">
            {clients.length} klientów · {activities.length} działań
          </Badge>
        </div>

        {/* Timeline grid */}
        <div className="border border-border rounded-lg overflow-hidden bg-card">
          <div className="flex">
            {/* Fixed left column */}
            <div className="shrink-0 border-r border-border bg-card z-10" style={{ width: NAME_COL_WIDTH }}>
              <div className="h-10 border-b border-border flex items-center px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider bg-muted/30">
                Kontakt
              </div>
              {clients.map(client => (
                <div
                  key={client.id}
                  className="border-b border-border/50 flex items-center gap-2 px-3 hover:bg-muted/30 transition-colors"
                  style={{ height: clientRowHeight[client.id] || MIN_ROW_HEIGHT }}
                >
                  {client.client_type === "company" ? (
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  )}
                  <Link
                    to={`/clients/${client.id}`}
                    className="text-[11px] font-medium text-primary hover:underline truncate flex-1"
                  >
                    {client.name}
                  </Link>
                  {client.phone && (
                    <a href={`tel:${client.phone.replace(/\s/g, "")}`} className="text-muted-foreground hover:text-primary shrink-0" onClick={e => e.stopPropagation()}>
                      <Phone className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
              {clients.length === 0 && (
                <div className="flex items-center justify-center h-24 text-xs text-muted-foreground">
                  <Calendar className="h-4 w-4 mr-1.5" />
                  Brak zaplanowanych działań
                </div>
              )}
            </div>

            {/* Scrollable timeline area */}
            <div className="flex-1 overflow-x-auto" ref={scrollRef}>
              <div style={{ width: DAYS_TO_SHOW * DAY_WIDTH, minWidth: "100%" }}>
                {/* Day headers */}
                <div className="h-10 border-b border-border flex bg-muted/30">
                  {days.map((day, i) => {
                    const today = isToday(day);
                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                    return (
                      <div
                        key={i}
                        className={`flex flex-col items-center justify-center border-r border-border/50 text-center ${
                          today ? "bg-primary/10 font-bold" : isWeekend ? "bg-muted/50" : ""
                        }`}
                        style={{ width: DAY_WIDTH, minWidth: DAY_WIDTH }}
                      >
                        <span className={`text-[10px] uppercase ${today ? "text-primary" : "text-muted-foreground"}`}>
                          {format(day, "EEE", { locale: pl })}
                        </span>
                        <span className={`text-[11px] ${today ? "text-primary font-bold" : ""}`}>
                          {format(day, "d MMM", { locale: pl })}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Client activity rows */}
                {clients.map(client => {
                  const clientActs = activitiesByClient[client.id] ?? [];
                  return (
                    <div
                      key={client.id}
                      className="border-b border-border/50 relative flex"
                      style={{ height: clientRowHeight[client.id] || MIN_ROW_HEIGHT }}
                    >
                      {/* Day cell backgrounds — clickable + drop targets */}
                      {days.map((day, i) => {
                        const today = isToday(day);
                        const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                        const isDragOver = dragOverDay?.clientId === client.id && dragOverDay?.dayIndex === i;
                        // Check if this cell has any activity
                        const dateStr = format(day, "yyyy-MM-dd");
                        const hasActivity = clientActs.some(a => a.due_date === dateStr);
                        return (
                          <div
                            key={i}
                            className={`border-r border-border/30 cursor-pointer transition-colors group ${
                              today ? "bg-primary/5" : isWeekend ? "bg-muted/20" : ""
                            } ${isDragOver ? "bg-primary/15 ring-1 ring-inset ring-primary/40" : ""} ${
                              !hasActivity ? "hover:bg-primary/5" : ""
                            }`}
                            style={{ width: DAY_WIDTH, minWidth: DAY_WIDTH }}
                            onClick={() => {
                              if (!hasActivity) handleCellClick(client.id, i);
                            }}
                            onDragOver={(e) => handleDragOver(e, client.id, i)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, client.id, i)}
                          >
                            {!hasActivity && (
                              <div className="w-full h-full flex items-center justify-center opacity-0 group-hover:opacity-40 transition-opacity">
                                <Plus className="h-3.5 w-3.5 text-muted-foreground" />
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Activity pills — draggable, stacked */}
                      {(() => {
                        const clientActs = activitiesByClient[client.id] ?? [];
                        // Group by date and assign stack index
                        const dateIndexMap: Record<string, number> = {};
                        return clientActs.map(act => {
                          const actDate = new Date(act.due_date);
                          const dayIndex = differenceInDays(actDate, startDate);
                          if (dayIndex < 0 || dayIndex >= DAYS_TO_SHOW) return null;

                          const stackIdx = dateIndexMap[act.due_date] || 0;
                          dateIndexMap[act.due_date] = stackIdx + 1;

                          const color = ACTIVITY_TYPE_COLORS[act.activity_type] || "hsl(var(--muted-foreground))";
                          const icon = ACTIVITY_ICONS[act.activity_type] || "📌";
                          const label = ACTIVITY_TYPE_LABELS[act.activity_type] || act.activity_type;
                          const timeStr = act.due_time ? act.due_time.slice(0, 5) : "";
                          const isDragging = dragActivity?.id === act.id;

                          return (
                            <Tooltip key={act.id}>
                              <TooltipTrigger asChild>
                                <div
                                  draggable
                                  onDragStart={(e) => handleDragStart(e, act)}
                                  onDragEnd={handleDragEnd}
                                  className={`absolute flex items-center gap-1 rounded-md px-1.5 text-[10px] font-medium cursor-grab active:cursor-grabbing transition-all hover:scale-105 hover:shadow-md ${
                                    act.is_done ? "opacity-50 line-through" : ""
                                  } ${isDragging ? "opacity-30 scale-95" : ""}`}
                                  style={{
                                    left: dayIndex * DAY_WIDTH + 4,
                                    top: ROW_PADDING / 2 + stackIdx * (PILL_HEIGHT + PILL_GAP),
                                    maxWidth: DAY_WIDTH - 8,
                                    height: PILL_HEIGHT,
                                    backgroundColor: color + "20",
                                    borderLeft: `3px solid ${color}`,
                                    color: color,
                                    zIndex: isDragging ? 50 : 5,
                                  }}
                                >
                                  <span className="text-xs leading-none">{icon}</span>
                                  <span className="truncate leading-tight">
                                    {timeStr && <span className="font-bold mr-0.5">{timeStr}</span>}
                                    {act.title}
                                  </span>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-xs">
                                <div className="text-xs space-y-1">
                                  <div className="font-semibold">{icon} {act.title}</div>
                                  <div className="text-muted-foreground">{label} · {format(actDate, "d MMM yyyy", { locale: pl })}{timeStr && ` · ${timeStr}`}</div>
                                  {act.is_done && <Badge variant="secondary" className="text-[9px]">Wykonane</Badge>}
                                  <div className="text-muted-foreground/60 italic">Przeciągnij aby przenieść</div>
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          );
                        });
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* New Activity Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">
              Nowe działanie {formClientName && <span className="text-muted-foreground font-normal">· {formClientName}</span>}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label className="text-xs">Temat *</Label>
              <Input
                value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                placeholder="Np. Telefon do klienta"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Typ</Label>
                <Select value={form.activity_type} onValueChange={v => setForm(f => ({ ...f, activity_type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACTIVITY_TYPE_OPTIONS.map(o => (
                      <SelectItem key={o.key} value={o.key}>
                        {ACTIVITY_ICONS[o.key]} {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Data</Label>
                <Input
                  type="date"
                  value={form.due_date}
                  onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Godzina rozpoczęcia</Label>
                <Input
                  type="time"
                  value={form.due_time}
                  onChange={e => setForm(f => ({ ...f, due_time: e.target.value }))}
                />
              </div>
              <div>
                <Label className="text-xs">Godzina zakończenia</Label>
                <Input
                  type="time"
                  value={form.end_time}
                  onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label className="text-xs">Opis</Label>
              <Textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={2}
                placeholder="Opcjonalny opis..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                Anuluj
              </Button>
              <Button type="submit" size="sm" className="gap-1">
                <Plus className="h-3.5 w-3.5" /> Dodaj
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  );
}
