/**
 * RealizationAutoTasksManagement – Admin settings for managing
 * auto-created tasks when a contract is signed (Realizacja pipeline).
 */
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, GripVertical, Pencil, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Template {
  id: string;
  name: string;
  activity_type: string;
  assignee_type: string;
  assignee_user_id: string | null;
  assignee_group_id: string | null;
  due_offset_days: number;
  due_time: string;
  financing_types: string[];
  is_active: boolean;
  sort_order: number;
}

interface UserGroup { id: string; name: string; }
interface Profile { user_id: string; full_name: string; }

const ACTIVITY_TYPES = [
  { value: "task", label: "Zadanie" },
  { value: "call", label: "Telefon" },
  { value: "meeting", label: "Spotkanie" },
  { value: "email", label: "E-mail" },
];

const FINANCING_OPTIONS = [
  { value: "gotowka", label: "Gotówka" },
  { value: "dotacja_pit", label: "Dotacja (PIT)" },
  { value: "dotacja_prefin", label: "Dotacja (Prefinansowanie)" },
];

const emptyTemplate: Omit<Template, "id"> = {
  name: "",
  activity_type: "task",
  assignee_type: "group",
  assignee_user_id: null,
  assignee_group_id: null,
  due_offset_days: 0,
  due_time: "10:00",
  financing_types: ["gotowka", "dotacja_pit", "dotacja_prefin"],
  is_active: true,
  sort_order: 0,
};

export default function RealizationAutoTasksManagement() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [groups, setGroups] = useState<UserGroup[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<Template | null>(null);
  const [form, setForm] = useState<Omit<Template, "id">>(emptyTemplate);

  const load = async () => {
    const [tRes, gRes, pRes] = await Promise.all([
      supabase.from("realization_auto_task_templates").select("*").order("sort_order"),
      supabase.from("user_groups").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("profiles").select("user_id, full_name").order("full_name"),
    ]);
    setTemplates((tRes.data as Template[]) ?? []);
    setGroups((gRes.data as UserGroup[]) ?? []);
    setProfiles((pRes.data as Profile[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyTemplate, sort_order: templates.length });
    setEditOpen(true);
  };

  const openEdit = (t: Template) => {
    setEditing(t);
    setForm({ ...t });
    setEditOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) {
      toast({ title: "Podaj nazwę zadania", variant: "destructive" });
      return;
    }
    if (editing) {
      await supabase.from("realization_auto_task_templates").update(form as any).eq("id", editing.id);
      toast({ title: "Zapisano zmiany" });
    } else {
      await supabase.from("realization_auto_task_templates").insert(form as any);
      toast({ title: "Dodano szablon" });
    }
    setEditOpen(false);
    load();
  };

  const remove = async (id: string) => {
    await supabase.from("realization_auto_task_templates").delete().eq("id", id);
    toast({ title: "Usunięto szablon" });
    load();
  };

  const toggleActive = async (id: string, active: boolean) => {
    await supabase.from("realization_auto_task_templates").update({ is_active: active } as any).eq("id", id);
    load();
  };

  const toggleFinancing = (ft: string) => {
    setForm(prev => ({
      ...prev,
      financing_types: prev.financing_types.includes(ft)
        ? prev.financing_types.filter(f => f !== ft)
        : [...prev.financing_types, ft],
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Automaty startowe Realizacji</h3>
          <p className="text-xs text-muted-foreground">Zadania tworzone automatycznie po podpisaniu umowy.</p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={openNew}>
          <Plus className="h-3.5 w-3.5" /> Dodaj szablon
        </Button>
      </div>

      <div className="space-y-2">
        {templates.map(t => (
          <Card key={t.id} className={!t.is_active ? "opacity-50" : ""}>
            <CardContent className="flex items-center gap-3 py-2 px-3">
              <GripVertical className="h-4 w-4 text-muted-foreground shrink-0 cursor-grab" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{t.name}</p>
                <div className="flex gap-1 flex-wrap mt-0.5">
                  <Badge variant="outline" className="text-[10px]">
                    {ACTIVITY_TYPES.find(a => a.value === t.activity_type)?.label ?? t.activity_type}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    +{t.due_offset_days}d {t.due_time?.slice(0, 5)}
                  </Badge>
                  {t.assignee_group_id && (
                    <Badge variant="secondary" className="text-[10px]">
                      {groups.find(g => g.id === t.assignee_group_id)?.name ?? "Grupa"}
                    </Badge>
                  )}
                  {t.financing_types.map(ft => (
                    <Badge key={ft} variant="outline" className="text-[9px]">
                      {FINANCING_OPTIONS.find(f => f.value === ft)?.label ?? ft}
                    </Badge>
                  ))}
                </div>
              </div>
              <Switch checked={t.is_active} onCheckedChange={v => toggleActive(t.id, v)} />
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(t)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => remove(t.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>
        ))}
        {templates.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">Brak szablonów. Kliknij „Dodaj szablon".</p>
        )}
      </div>

      {/* Edit/Create dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">{editing ? "Edytuj szablon" : "Nowy szablon"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nazwa zadania *</Label>
              <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} className="h-9 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Typ działania</Label>
              <Select value={form.activity_type} onValueChange={v => setForm(p => ({ ...p, activity_type: v }))}>
                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ACTIVITY_TYPES.map(a => <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Przypisanie</Label>
              <div className="flex gap-1 mb-1">
                {(["group", "user", "company"] as const).map(t => (
                  <Button key={t} type="button" size="sm" variant={form.assignee_type === t ? "default" : "outline"} className="h-7 text-xs"
                    onClick={() => setForm(p => ({ ...p, assignee_type: t, assignee_user_id: null, assignee_group_id: null }))}>
                    {t === "group" ? "Grupa" : t === "user" ? "Użytkownik" : "Firma"}
                  </Button>
                ))}
              </div>
              {form.assignee_type === "group" && (
                <Select value={form.assignee_group_id ?? ""} onValueChange={v => setForm(p => ({ ...p, assignee_group_id: v }))}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Wybierz grupę..." /></SelectTrigger>
                  <SelectContent>
                    {groups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              {form.assignee_type === "user" && (
                <Select value={form.assignee_user_id ?? ""} onValueChange={v => setForm(p => ({ ...p, assignee_user_id: v }))}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Wybierz użytkownika..." /></SelectTrigger>
                  <SelectContent>
                    {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Offset (dni)</Label>
                <Input type="number" min={0} value={form.due_offset_days} onChange={e => setForm(p => ({ ...p, due_offset_days: parseInt(e.target.value) || 0 }))} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Godzina</Label>
                <Input type="time" value={form.due_time} onChange={e => setForm(p => ({ ...p, due_time: e.target.value }))} className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Dotyczy finansowania</Label>
              <div className="flex gap-3 flex-wrap">
                {FINANCING_OPTIONS.map(f => (
                  <div key={f.value} className="flex items-center gap-1.5">
                    <Checkbox
                      checked={form.financing_types.includes(f.value)}
                      onCheckedChange={() => toggleFinancing(f.value)}
                    />
                    <span className="text-xs">{f.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Anuluj</Button>
            <Button onClick={save}>{editing ? "Zapisz" : "Dodaj"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
