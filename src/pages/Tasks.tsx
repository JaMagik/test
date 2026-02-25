import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, CheckSquare, Calendar } from "lucide-react";
import { toast } from "@/hooks/use-toast";

export default function Tasks() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<any[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", due_date: "" });
  const [filter, setFilter] = useState<"all" | "today" | "overdue" | "done">("all");

  const load = async () => {
    if (!user) return;
    let query = supabase.from("tasks").select("*").eq("assigned_to", user.id).order("due_date", { ascending: true, nullsFirst: false });
    if (filter === "today") {
      const today = new Date().toISOString().split("T")[0];
      query = query.eq("due_date", today).eq("is_completed", false);
    } else if (filter === "overdue") {
      const today = new Date().toISOString().split("T")[0];
      query = query.lt("due_date", today).eq("is_completed", false);
    } else if (filter === "done") {
      query = query.eq("is_completed", true);
    } else {
      query = query.eq("is_completed", false);
    }
    const { data } = await query;
    setTasks(data ?? []);
  };

  useEffect(() => { load(); }, [user, filter]);

  const toggleTask = async (id: string, completed: boolean) => {
    await supabase.from("tasks").update({ is_completed: completed }).eq("id", id);
    if (completed) {
      const task = tasks.find(t => t.id === id);
      await logTimelineEvent({
        eventType: "task_completed",
        title: `Wykonano zadanie: ${task?.title || ""}`,
        description: `Zadanie oznaczone jako wykonane`,
        dealId: task?.deal_id || null,
        entityType: "task",
        entityId: id,
        userId: user?.id,
      });
    }
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("tasks").insert({
      title: form.title,
      description: form.description || null,
      due_date: form.due_date || null,
      assigned_to: user?.id,
    });
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Zadanie dodane" });
      setDialogOpen(false);
      setForm({ title: "", description: "", due_date: "" });
      load();
    }
  };

  const filters = [
    { key: "all", label: "Aktywne" },
    { key: "today", label: "Dzisiaj" },
    { key: "overdue", label: "Przeterminowane" },
    { key: "done", label: "Wykonane" },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Moje zadania</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2"><Plus className="h-4 w-4" /> Nowe zadanie</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nowe zadanie</DialogTitle></DialogHeader>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="space-y-1">
                <Label>Tytuł *</Label>
                <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required />
              </div>
              <div className="space-y-1">
                <Label>Termin</Label>
                <Input type="date" value={form.due_date} onChange={e => setForm(f => ({ ...f, due_date: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <Label>Opis</Label>
                <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <Button type="submit" className="w-full">Zapisz</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-2">
        {filters.map(f => (
          <Button key={f.key} variant={filter === f.key ? "default" : "outline"} size="sm" onClick={() => setFilter(f.key)}>
            {f.label}
          </Button>
        ))}
      </div>

      <div className="space-y-2">
        {tasks.length === 0 ? (
          <Card className="border-border/50">
            <CardContent className="py-12 text-center text-muted-foreground">
              <CheckSquare className="mx-auto mb-2 h-8 w-8" />
              Brak zadań w tej kategorii
            </CardContent>
          </Card>
        ) : tasks.map(t => (
          <Card key={t.id} className="border-border/50 hover:shadow-sm transition-shadow">
            <CardContent className="flex items-center gap-3 p-4">
              <Checkbox
                checked={t.is_completed}
                onCheckedChange={(checked) => toggleTask(t.id, !!checked)}
              />
              <div className="flex-1 min-w-0">
                <p className={`font-medium ${t.is_completed ? "line-through text-muted-foreground" : ""}`}>{t.title}</p>
                {t.description && <p className="text-sm text-muted-foreground truncate">{t.description}</p>}
              </div>
              {t.due_date && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="h-3 w-3" />
                  {new Date(t.due_date).toLocaleDateString("pl-PL")}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
