import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Wrench } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const PRIORITY_MAP: Record<string, { label: string; class: string }> = {
  low: { label: "Niski", class: "bg-muted text-muted-foreground" },
  medium: { label: "Średni", class: "bg-primary/10 text-primary" },
  high: { label: "Wysoki", class: "bg-warning/10 text-warning" },
  urgent: { label: "Pilne", class: "bg-destructive/10 text-destructive" },
};

const STATUS_LABELS: Record<string, string> = {
  open: "Otwarte",
  in_progress: "W trakcie",
  waiting: "Oczekuje",
  resolved: "Rozwiązane",
  closed: "Zamknięte",
};

export default function ServiceTickets() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ title: "", client_id: "", description: "", device_system: "", priority: "medium" });

  const load = async () => {
    const { data } = await supabase.from("service_tickets").select("*, clients(name)").order("created_at", { ascending: false });
    setTickets(data ?? []);
  };

  useEffect(() => {
    load();
    supabase.from("clients").select("id, name").order("name").then(({ data }) => setClients(data ?? []));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("service_tickets").insert({
      title: form.title,
      client_id: form.client_id,
      description: form.description || null,
      device_system: form.device_system || null,
      priority: form.priority as any,
    });
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Zgłoszenie utworzone" });
      setDialogOpen(false);
      setForm({ title: "", client_id: "", description: "", device_system: "", priority: "medium" });
      load();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Serwis</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> Nowe zgłoszenie</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nowe zgłoszenie serwisowe</DialogTitle></DialogHeader>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="space-y-1">
                <Label>Tytuł *</Label>
                <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
              </div>
              <div className="space-y-1">
                <Label>Klient *</Label>
                <Select value={form.client_id} onValueChange={v => setForm(f => ({ ...f, client_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Wybierz klienta" /></SelectTrigger>
                  <SelectContent>
                    {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Urządzenie / System</Label>
                <Input value={form.device_system} onChange={e => setForm(f => ({ ...f, device_system: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Priorytet</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Niski</SelectItem>
                    <SelectItem value="medium">Średni</SelectItem>
                    <SelectItem value="high">Wysoki</SelectItem>
                    <SelectItem value="urgent">Pilne</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Opis</Label>
                <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <Button type="submit" className="w-full" disabled={!form.client_id}>Zapisz</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="border-border/50">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tytuł</TableHead>
                <TableHead>Klient</TableHead>
                <TableHead>Urządzenie</TableHead>
                <TableHead>Priorytet</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Data</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">
                    <Wrench className="mx-auto mb-1 h-6 w-6" />
                    Brak zgłoszeń serwisowych
                  </TableCell>
                </TableRow>
              ) : tickets.map(t => {
                const prioInfo = PRIORITY_MAP[t.priority] ?? { label: t.priority, class: "" };
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.title}</TableCell>
                    <TableCell>{t.clients?.name ?? "—"}</TableCell>
                    <TableCell>{t.device_system ?? "—"}</TableCell>
                    <TableCell><Badge className={`${prioInfo.class} text-[10px] px-1.5 py-0`}>{prioInfo.label}</Badge></TableCell>
                    <TableCell>{STATUS_LABELS[t.status] ?? t.status}</TableCell>
                    <TableCell>{new Date(t.created_at).toLocaleDateString("pl-PL")}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
