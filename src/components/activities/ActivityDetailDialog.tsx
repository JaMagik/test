import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "@/hooks/use-toast";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { Check, Ban, RotateCcw, CalendarDays, Edit, User, Clock } from "lucide-react";
import { getActivityCfg } from "@/utils/activityConfig";
import { format } from "date-fns";
import { pl } from "date-fns/locale";
import { cn } from "@/lib/utils";

export interface ActivityCalendarEvent {
  id: string;
  activityId?: string;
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
}


import { PRIORITY_OPTIONS, getPriorityConfig } from "@/utils/priorityConfig";

interface Props {
  event: ActivityCalendarEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onActionComplete: () => void;
  userId?: string;
}

interface ActivityDetail {
  assigned_to: string | null;
  priority: string | null;
  description: string | null;
  status: string;
  deal_id: string | null;
  client_id: string | null;
  due_date: string | null;
  due_time: string | null;
  title: string;
  activity_type: string;
}

interface Profile {
  user_id: string;
  full_name: string;
}

type ConfirmAction = "done" | "cancel" | "reopen" | null;

export function ActivityDetailDialog({ event, open, onOpenChange, onActionComplete, userId }: Props) {
  const [detail, setDetail] = useState<ActivityDetail | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);

  // Reschedule state
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState<Date | undefined>();
  const [rescheduleTime, setRescheduleTime] = useState("09:00");

  // Edit state
  const [editOpen, setEditOpen] = useState(false);
  const [editOwner, setEditOwner] = useState<string>("");
  const [editPriority, setEditPriority] = useState<string>("medium");
  const [editDescription, setEditDescription] = useState("");

  useEffect(() => {
    if (!open || !event?.activityId) {
      setDetail(null);
      setConfirmAction(null);
      setRescheduleOpen(false);
      setEditOpen(false);
      return;
    }

    const fetchData = async () => {
      setLoading(true);
      const [actRes, profRes] = await Promise.all([
        supabase.from("activities").select("assigned_to, priority, description, status, deal_id, client_id, due_date, due_time, title, activity_type").eq("id", event.activityId!).single(),
        supabase.from("profiles").select("user_id, full_name"),
      ]);

      if (actRes.data) {
        setDetail(actRes.data as ActivityDetail);
        setEditOwner(actRes.data.assigned_to || "");
        setEditPriority(actRes.data.priority || "medium");
        setEditDescription(actRes.data.description || "");
        if (actRes.data.due_date) {
          setRescheduleDate(new Date(actRes.data.due_date + "T12:00:00"));
        }
        setRescheduleTime(actRes.data.due_time?.substring(0, 5) || "09:00");
      }
      setProfiles((profRes.data as Profile[]) || []);
      setLoading(false);
    };

    fetchData();
  }, [open, event?.activityId]);

  if (!event || !event.activityId) return null;

  const ownerName = profiles.find(p => p.user_id === detail?.assigned_to)?.full_name || "—";
  const isOpen = detail?.status === "open";

  const closeAndRefresh = () => {
    onOpenChange(false);
    onActionComplete();
  };

  const handleMarkDone = async () => {
    if (confirmAction !== "done") {
      setConfirmAction("done");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("activities").update({ status: "done", is_done: true, completed_at: new Date().toISOString() } as any).eq("id", event.activityId!);
    if (error) {
      toast({ title: "Błąd", description: "Nie udało się oznaczyć jako wykonane.", variant: "destructive" });
      setLoading(false);
      return;
    }
    await logTimelineEvent({
      eventType: "activity_completed",
      title: "Wykonano działanie",
      description: detail?.title || event.title,
      clientId: detail?.client_id || event.clientId,
      dealId: detail?.deal_id || event.dealId,
      entityType: "activity",
      entityId: event.activityId,
      userId,
    });
    toast({ title: "Oznaczono jako wykonane" });
    setLoading(false);
    closeAndRefresh();
  };

  const handleCancel = async () => {
    if (confirmAction !== "cancel") {
      setConfirmAction("cancel");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("activities").update({ status: "canceled" } as any).eq("id", event.activityId!);
    if (error) {
      toast({ title: "Błąd", description: "Nie udało się anulować.", variant: "destructive" });
      setLoading(false);
      return;
    }
    await logTimelineEvent({
      eventType: "activity_canceled",
      title: "Anulowano działanie",
      description: detail?.title || event.title,
      clientId: detail?.client_id || event.clientId,
      dealId: detail?.deal_id || event.dealId,
      entityType: "activity",
      entityId: event.activityId,
      userId,
    });
    toast({ title: "Anulowano działanie" });
    setLoading(false);
    closeAndRefresh();
  };

  const handleReopen = async () => {
    if (confirmAction !== "reopen") {
      setConfirmAction("reopen");
      return;
    }
    setLoading(true);
    const { error } = await supabase.from("activities").update({ status: "open", is_done: false, completed_at: null } as any).eq("id", event.activityId!);
    if (error) {
      toast({ title: "Błąd", variant: "destructive" });
      setLoading(false);
      return;
    }
    await logTimelineEvent({
      eventType: "activity_reopened",
      title: "Ponownie otwarto działanie",
      description: detail?.title || event.title,
      clientId: detail?.client_id || event.clientId,
      dealId: detail?.deal_id || event.dealId,
      entityType: "activity",
      entityId: event.activityId,
      userId,
    });
    toast({ title: "Przywrócono działanie" });
    setLoading(false);
    closeAndRefresh();
  };

  const handleReschedule = async () => {
    if (!rescheduleDate) return;
    setLoading(true);
    const newDate = format(rescheduleDate, "yyyy-MM-dd");
    const oldDate = detail?.due_date || event.date;
    const oldTime = detail?.due_time?.substring(0, 5) || event.time || "brak";

    const { error } = await supabase.from("activities").update({
      due_date: newDate,
      due_time: rescheduleTime,
    } as any).eq("id", event.activityId!);

    if (error) {
      toast({ title: "Błąd", description: "Nie udało się przełożyć.", variant: "destructive" });
      setLoading(false);
      return;
    }

    const fmtOld = `${oldDate} ${oldTime}`;
    const fmtNew = `${newDate} ${rescheduleTime}`;

    await logTimelineEvent({
      eventType: "activity_updated",
      title: "Zmieniono termin działania",
      description: `${fmtOld} → ${fmtNew}`,
      clientId: detail?.client_id || event.clientId,
      dealId: detail?.deal_id || event.dealId,
      entityType: "activity",
      entityId: event.activityId,
      userId,
      metadata: { old_date: oldDate, old_time: oldTime, new_date: newDate, new_time: rescheduleTime },
    });

    toast({ title: "Zmieniono termin działania", description: `${fmtOld} → ${fmtNew}` });
    setLoading(false);
    closeAndRefresh();
  };

  const handleEditSave = async () => {
    setLoading(true);
    const changedFields: string[] = [];
    const updateData: any = {};

    if (editOwner !== (detail?.assigned_to || "")) {
      updateData.assigned_to = editOwner || null;
      changedFields.push("owner");
    }
    if (editPriority !== (detail?.priority || "medium")) {
      updateData.priority = editPriority;
      changedFields.push("priorytet");
    }
    if (editDescription !== (detail?.description || "")) {
      updateData.description = editDescription || null;
      changedFields.push("notatka");
    }

    if (changedFields.length === 0) {
      setEditOpen(false);
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("activities").update(updateData).eq("id", event.activityId!);
    if (error) {
      toast({ title: "Błąd", description: "Nie udało się zapisać zmian.", variant: "destructive" });
      setLoading(false);
      return;
    }

    await logTimelineEvent({
      eventType: "activity_updated",
      title: "Zaktualizowano działanie",
      description: `Zmieniono: ${changedFields.join(", ")}`,
      clientId: detail?.client_id || event.clientId,
      dealId: detail?.deal_id || event.dealId,
      entityType: "activity",
      entityId: event.activityId,
      userId,
      metadata: { changed_fields: changedFields },
    });

    toast({ title: "Zapisano zmiany", description: `Zmieniono: ${changedFields.join(", ")}` });
    setLoading(false);
    closeAndRefresh();
  };

  const actType = detail?.activity_type || event.activityType || "note";
  const priority = detail?.priority || "medium";

  return (
    <Dialog open={open} onOpenChange={(o) => {
      if (!o) {
        setConfirmAction(null);
        setRescheduleOpen(false);
        setEditOpen(false);
      }
      onOpenChange(o);
    }}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            {(() => { const cfg = getActivityCfg(actType); const I = cfg.icon; return <I className={`h-4 w-4 ${cfg.color}`} />; })()}
            <span>{getActivityCfg(actType).label}</span>
            {!isOpen && detail && (
              <Badge variant="outline" className="ml-auto text-[10px]">
                {detail.status === "done" ? "Wykonane" : detail.status === "canceled" ? "Anulowane" : detail.status}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription className="sr-only">Szczegóły działania</DialogDescription>
        </DialogHeader>

        {loading && !detail ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Ładowanie...</div>
        ) : (
          <div className="space-y-4">
            {/* Info section */}
            <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
              <span className="text-muted-foreground">Tytuł:</span>
              <span className="font-medium">{detail?.title || event.title}</span>

              {event.clientName && (
                <>
                  <span className="text-muted-foreground">Klient:</span>
                  <span>{event.clientName}</span>
                </>
              )}

              <span className="text-muted-foreground">Owner:</span>
              <span>{ownerName}</span>

              <span className="text-muted-foreground">Priorytet:</span>
              <Badge variant="secondary" className={cn("text-xs w-fit", getPriorityConfig(priority).badgeClass)}>
                <span className={cn("h-2 w-2 rounded-full mr-1", getPriorityConfig(priority).dotClass)} />
                {getPriorityConfig(priority).label}
              </Badge>

              <span className="text-muted-foreground">Termin:</span>
              <span>{detail?.due_date || event.date} {detail?.due_time?.substring(0, 5) || event.time || ""}</span>

              {detail?.description && (
                <>
                  <span className="text-muted-foreground">Notatka:</span>
                  <span className="whitespace-pre-wrap text-xs">{detail.description}</span>
                </>
              )}
            </div>

            {/* Actions */}
            <div className="border-t border-border pt-3 space-y-2">
              {isOpen ? (
                <>
                  {/* Mark done */}
                  <Button
                    variant={confirmAction === "done" ? "default" : "outline"}
                    size="sm"
                    className="w-full justify-start gap-2"
                    onClick={handleMarkDone}
                    disabled={loading}
                  >
                    <Check className="h-4 w-4" />
                    {confirmAction === "done" ? "Czy na pewno? Kliknij ponownie." : "Oznacz jako wykonane"}
                  </Button>

                  {/* Cancel */}
                  <Button
                    variant={confirmAction === "cancel" ? "destructive" : "outline"}
                    size="sm"
                    className="w-full justify-start gap-2"
                    onClick={handleCancel}
                    disabled={loading}
                  >
                    <Ban className="h-4 w-4" />
                    {confirmAction === "cancel" ? "Czy na pewno? Kliknij ponownie." : "Anuluj działanie"}
                  </Button>
                </>
              ) : (
                <Button
                  variant={confirmAction === "reopen" ? "default" : "outline"}
                  size="sm"
                  className="w-full justify-start gap-2"
                  onClick={handleReopen}
                  disabled={loading}
                >
                  <RotateCcw className="h-4 w-4" />
                  {confirmAction === "reopen" ? "Czy na pewno? Kliknij ponownie." : "Przywróć (otwórz ponownie)"}
                </Button>
              )}

              {/* Reschedule */}
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2"
                  onClick={() => { setRescheduleOpen(!rescheduleOpen); setEditOpen(false); setConfirmAction(null); }}
                  disabled={loading}
                >
                  <CalendarDays className="h-4 w-4" />
                  Przełóż
                </Button>

                {rescheduleOpen && (
                  <div className="mt-2 border border-border rounded-lg p-3 space-y-3 bg-muted/30">
                    <div>
                      <Label className="text-xs">Nowa data</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" size="sm" className={cn("w-full justify-start text-left font-normal mt-1", !rescheduleDate && "text-muted-foreground")}>
                            <CalendarDays className="mr-2 h-4 w-4" />
                            {rescheduleDate ? format(rescheduleDate, "d MMMM yyyy", { locale: pl }) : "Wybierz datę"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={rescheduleDate}
                            onSelect={setRescheduleDate}
                            initialFocus
                            className={cn("p-3 pointer-events-auto")}
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div>
                      <Label className="text-xs">Nowa godzina</Label>
                      <Input
                        type="time"
                        value={rescheduleTime}
                        onChange={(e) => setRescheduleTime(e.target.value)}
                        className="mt-1"
                      />
                    </div>
                    <Button size="sm" onClick={handleReschedule} disabled={loading || !rescheduleDate} className="w-full">
                      Zapisz nowy termin
                    </Button>
                  </div>
                )}
              </div>

              {/* Edit */}
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2"
                  onClick={() => { setEditOpen(!editOpen); setRescheduleOpen(false); setConfirmAction(null); }}
                  disabled={loading}
                >
                  <Edit className="h-4 w-4" />
                  Edytuj
                </Button>

                {editOpen && (
                  <div className="mt-2 border border-border rounded-lg p-3 space-y-3 bg-muted/30">
                    <div>
                      <Label className="text-xs">Owner</Label>
                      <Select value={editOwner} onValueChange={setEditOwner}>
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Wybierz osobę" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">— brak —</SelectItem>
                          {profiles.map(p => (
                            <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Priorytet</Label>
                      <Select value={editPriority} onValueChange={setEditPriority}>
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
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
                    <div>
                      <Label className="text-xs">Notatka</Label>
                      <Textarea
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="mt-1 min-h-[60px]"
                        placeholder="Dodaj notatkę..."
                      />
                    </div>
                    <Button size="sm" onClick={handleEditSave} disabled={loading} className="w-full">
                      Zapisz zmiany
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
