import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  dealId: string;
  clientId?: string;
}

const EVENT_TYPE_LABELS: Record<string, string> = {
  milestone: "Kamień milowy", installation: "Montaż", delivery: "Dostawa",
  payment: "Płatność", status_change: "Zmiana statusu", other: "Inne",
};

const EVENT_TYPE_ICONS: Record<string, string> = {
  milestone: "🏁", installation: "🔧", delivery: "📦",
  payment: "💰", status_change: "🔄", other: "📌",
};

export default function DealEventsTab({ dealId, clientId }: Props) {
  const { user } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState("milestone");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(new Date().toISOString().split("T")[0]);

  useEffect(() => { load(); }, [dealId]);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("events").select("*").eq("deal_id", dealId).order("event_date", { ascending: false });
    setEvents(data ?? []);
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!title.trim()) { toast({ title: "Podaj tytuł", variant: "destructive" }); return; }
    await supabase.from("events").insert({
      deal_id: dealId,
      client_id: clientId || null,
      title,
      event_type: eventType,
      description: description || null,
      event_date: new Date(eventDate).toISOString(),
      created_by: user?.id,
    });
    toast({ title: "Zdarzenie dodane" });
    setDialogOpen(false);
    setTitle(""); setDescription(""); setEventType("milestone");
    setEventDate(new Date().toISOString().split("T")[0]);
    load();
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie...</p>;

  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">Log zdarzeń ({events.length})</h4>
        <Button size="sm" onClick={() => setDialogOpen(true)} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Dodaj zdarzenie
        </Button>
      </div>

      {events.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-8">Brak zdarzeń</p>
      ) : (
        <div className="space-y-2">
          {events.map(evt => (
            <div key={evt.id} className="flex items-start gap-3 p-3 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors">
              <span className="text-lg">{EVENT_TYPE_ICONS[evt.event_type] ?? "📌"}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{evt.title}</span>
                  <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-muted">
                    {EVENT_TYPE_LABELS[evt.event_type] ?? evt.event_type}
                  </span>
                </div>
                {evt.description && <p className="text-xs text-muted-foreground mt-0.5">{evt.description}</p>}
                <p className="text-[10px] text-muted-foreground mt-1">
                  {new Date(evt.event_date).toLocaleDateString("pl-PL")}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nowe zdarzenie</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Tytuł *</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Typ</Label>
                <Select value={eventType} onValueChange={setEventType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Data</Label>
                <Input type="date" value={eventDate} onChange={e => setEventDate(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Opis</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} />
            </div>
            <Button onClick={handleCreate} className="w-full" disabled={!title.trim()}>Dodaj</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
