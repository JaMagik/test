import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, FolderKanban } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const PROJECT_STAGES: Record<string, { label: string; color: string }> = {
  planning: { label: "Planowanie", color: "bg-primary/10 text-primary" },
  procurement: { label: "Zakupy", color: "bg-info/10 text-info" },
  installation: { label: "Montaż", color: "bg-warning/10 text-warning" },
  commissioning: { label: "Uruchomienie", color: "bg-chart-4/10 text-chart-4" },
  handover: { label: "Odbiór", color: "bg-success/10 text-success" },
  completed: { label: "Zakończony", color: "bg-muted text-muted-foreground" },
};

export default function Projects() {
  const [projects, setProjects] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ title: "", client_id: "", scope_type: "heat_source" });

  const load = async () => {
    const { data } = await supabase.from("projects").select("*, clients(name)").order("created_at", { ascending: false });
    setProjects(data ?? []);
  };

  useEffect(() => {
    load();
    supabase.from("clients").select("id, name").order("name").then(({ data }) => setClients(data ?? []));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("projects").insert({
      title: form.title,
      client_id: form.client_id,
      scope_type: form.scope_type as any,
    });
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Projekt utworzony" });
      setDialogOpen(false);
      setForm({ title: "", client_id: "", scope_type: "heat_source" });
      load();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Projekty</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> Nowy projekt</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nowy projekt</DialogTitle></DialogHeader>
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
              <Button type="submit" className="w-full" disabled={!form.client_id}>Zapisz</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {projects.length === 0 ? (
        <Card className="border-border/50">
          <CardContent className="py-12 text-center text-muted-foreground">
            <FolderKanban className="mx-auto mb-2 h-8 w-8" />
            Brak projektów. Utwórz pierwszy projekt.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map(p => {
            const stageInfo = PROJECT_STAGES[p.stage] ?? { label: p.stage, color: "" };
            return (
              <Card key={p.id} className="hover:shadow-lg transition-all hover:-translate-y-0.5 border-border/50">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{p.title}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="text-muted-foreground">{p.clients?.name}</div>
                  <Badge className={stageInfo.color}>{stageInfo.label}</Badge>
                  {p.start_date && <div className="text-xs text-muted-foreground">Start: {new Date(p.start_date).toLocaleDateString("pl-PL")}</div>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
