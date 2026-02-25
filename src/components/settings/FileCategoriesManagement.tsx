import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Plus, Trash2, Pencil, GripVertical } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface FileCat { id: string; name: string; sort_order: number; is_active: boolean; }

interface Props { readOnly?: boolean; }

export default function FileCategoriesManagement({ readOnly }: Props) {
  const [cats, setCats] = useState<FileCat[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<FileCat | null>(null);
  const [editName, setEditName] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const load = async () => {
    const { data } = await supabase.from("file_category_definitions").select("*").order("sort_order");
    setCats((data as any) ?? []);
  };
  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await supabase.from("file_category_definitions").insert({ name: newName, sort_order: cats.length } as any);
    setNewName(""); setAddOpen(false); load(); toast({ title: "Kategoria dodana" });
  };

  const handleDelete = async (id: string) => {
    await supabase.from("file_category_definitions").delete().eq("id", id);
    load(); toast({ title: "Kategoria usunięta" });
  };

  const handleEdit = (c: FileCat) => { setEditing(c); setEditName(c.name); };
  const handleSaveEdit = async () => {
    if (!editing || !editName.trim()) return;
    await supabase.from("file_category_definitions").update({ name: editName } as any).eq("id", editing.id);
    setEditing(null); load(); toast({ title: "Kategoria zaktualizowana" });
  };

  const toggleActive = async (id: string, val: boolean) => {
    await supabase.from("file_category_definitions").update({ is_active: val } as any).eq("id", id);
    load();
  };

  const handleDragStart = (idx: number) => setDragIdx(idx);
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    const r = [...cats]; const [m] = r.splice(dragIdx, 1); r.splice(idx, 0, m);
    setCats(r); setDragIdx(idx);
  };
  const handleDragEnd = async () => {
    setDragIdx(null);
    await Promise.all(cats.map((c, i) => supabase.from("file_category_definitions").update({ sort_order: i } as any).eq("id", c.id)));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Kategorie załączników</h2>
        {!readOnly && <Button onClick={() => setAddOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> Dodaj kategorię</Button>}
      </div>
      <p className="text-sm text-muted-foreground">Kategorie plików używane przy dodawaniu załączników do klientów, transakcji i projektów.</p>

      <div className="space-y-2">
        {cats.map((c, idx) => (
          <Card key={c.id} className={`border-border/50 transition-opacity ${dragIdx === idx ? "opacity-50" : ""} ${!c.is_active ? "opacity-60" : ""}`}
            draggable={!readOnly} onDragStart={() => handleDragStart(idx)} onDragOver={e => handleDragOver(e, idx)} onDragEnd={handleDragEnd}>
            <CardContent className="p-3 flex items-center gap-3">
              {!readOnly && <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab flex-shrink-0" />}
              <span className="font-medium text-sm flex-1">{c.name}</span>
              {!readOnly && (
                <>
                  <Switch checked={c.is_active} onCheckedChange={v => toggleActive(c.id, v)} />
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(c.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </>
              )}
            </CardContent>
          </Card>
        ))}
        {cats.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak kategorii.</p>}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Dodaj kategorię</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa</Label><Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="np. Dokumentacja, Protokoły..." /></div>
            <Button onClick={handleAdd} className="w-full" disabled={!newName.trim()}>Dodaj</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edytuj kategorię</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa</Label><Input value={editName} onChange={e => setEditName(e.target.value)} /></div>
            <Button onClick={handleSaveEdit} className="w-full" disabled={!editName.trim()}>Zapisz</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
