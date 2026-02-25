import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Pencil, GripVertical } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface ScopeTypeDef {
  id: string; name: string; color: string; sort_order: number; is_active: boolean; scope_group: string;
}

const GROUP_LABELS: Record<string, string> = {
  KAMAN_ENERGY: "KAMAN Energy",
  KAMAN_NEST: "KAMAN Nest",
  INNE: "Inne",
};

interface Props { readOnly?: boolean; }

export default function ScopeTypesManagement({ readOnly }: Props) {
  const [types, setTypes] = useState<ScopeTypeDef[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#3b82f6");
  const [newGroup, setNewGroup] = useState("KAMAN_ENERGY");
  const [editing, setEditing] = useState<ScopeTypeDef | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("");
  const [editGroup, setEditGroup] = useState("KAMAN_ENERGY");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [filterGroup, setFilterGroup] = useState<string>("all");

  const load = async () => {
    const { data } = await supabase.from("scope_type_definitions").select("*").order("sort_order");
    setTypes((data as any) ?? []);
  };
  useEffect(() => { load(); }, []);

  const filtered = filterGroup === "all" ? types : types.filter(t => t.scope_group === filterGroup);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await supabase.from("scope_type_definitions").insert({ name: newName, color: newColor, scope_group: newGroup, sort_order: types.length } as any);
    setNewName(""); setNewColor("#3b82f6"); setNewGroup("KAMAN_ENERGY"); setAddOpen(false); load();
    toast({ title: "Typ zakresu dodany" });
  };

  const handleDelete = async (id: string) => {
    await supabase.from("scope_type_definitions").delete().eq("id", id);
    load(); toast({ title: "Typ zakresu usunięty" });
  };

  const handleEdit = (s: ScopeTypeDef) => {
    setEditing(s); setEditName(s.name); setEditColor(s.color); setEditGroup(s.scope_group);
  };

  const handleSaveEdit = async () => {
    if (!editing || !editName.trim()) return;
    await supabase.from("scope_type_definitions").update({ name: editName, color: editColor, scope_group: editGroup } as any).eq("id", editing.id);
    setEditing(null); load(); toast({ title: "Typ zakresu zaktualizowany" });
  };

  const toggleActive = async (id: string, val: boolean) => {
    await supabase.from("scope_type_definitions").update({ is_active: val } as any).eq("id", id);
    load();
  };

  const handleDragStart = (idx: number) => setDragIdx(idx);
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    const r = [...types]; const [m] = r.splice(dragIdx, 1); r.splice(idx, 0, m);
    setTypes(r); setDragIdx(idx);
  };
  const handleDragEnd = async () => {
    setDragIdx(null);
    await Promise.all(types.map((s, i) => supabase.from("scope_type_definitions").update({ sort_order: i } as any).eq("id", s.id)));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold">Typy zakresu inwestycji</h2>
        <div className="flex items-center gap-2">
          <Select value={filterGroup} onValueChange={setFilterGroup}>
            <SelectTrigger className="w-[160px] h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Wszystkie grupy</SelectItem>
              {Object.entries(GROUP_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
            </SelectContent>
          </Select>
          {!readOnly && <Button onClick={() => setAddOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> Dodaj typ</Button>}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Typy zakresu pogrupowane w: KAMAN Energy, KAMAN Nest, Inne. Nieaktywne typy nie pojawiają się w nowych transakcjach.</p>

      <div className="space-y-2">
        {filtered.map((s, idx) => (
          <Card key={s.id} className={`border-border/50 transition-opacity ${dragIdx === idx ? "opacity-50" : ""} ${!s.is_active ? "opacity-60" : ""}`}
            draggable={!readOnly} onDragStart={() => handleDragStart(idx)} onDragOver={e => handleDragOver(e, idx)} onDragEnd={handleDragEnd}>
            <CardContent className="p-3 flex items-center gap-3">
              {!readOnly && <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab flex-shrink-0" />}
              <div className="h-4 w-4 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
              <span className="font-medium text-sm flex-1">{s.name}</span>
              <Badge variant="outline" className="text-[10px]">{GROUP_LABELS[s.scope_group] ?? s.scope_group}</Badge>
              {!readOnly && (
                <>
                  <Switch checked={s.is_active} onCheckedChange={v => toggleActive(s.id, v)} />
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(s.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </>
              )}
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak typów zakresu.</p>}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Dodaj typ zakresu</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa</Label><Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="np. Fotowoltaika, Klimatyzacja..." /></div>
            <div className="space-y-1">
              <Label>Grupa nadrzędna</Label>
              <Select value={newGroup} onValueChange={setNewGroup}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(GROUP_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Kolor</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={newColor} onChange={e => setNewColor(e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
                <Input value={newColor} onChange={e => setNewColor(e.target.value)} className="flex-1" />
              </div>
            </div>
            <Button onClick={handleAdd} className="w-full" disabled={!newName.trim()}>Dodaj typ</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edytuj typ zakresu</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa</Label><Input value={editName} onChange={e => setEditName(e.target.value)} /></div>
            <div className="space-y-1">
              <Label>Grupa nadrzędna</Label>
              <Select value={editGroup} onValueChange={setEditGroup}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(GROUP_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Kolor</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={editColor} onChange={e => setEditColor(e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
                <Input value={editColor} onChange={e => setEditColor(e.target.value)} className="flex-1" />
              </div>
            </div>
            <Button onClick={handleSaveEdit} className="w-full" disabled={!editName.trim()}>Zapisz zmiany</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
