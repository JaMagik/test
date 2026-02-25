import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Pencil, GripVertical } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface PipelineStage {
  id: string; name: string; sort_order: number; color: string;
  is_win: boolean; is_loss: boolean; pipeline_id: string;
}

const PIPELINE_ID = "00000000-0000-0000-0000-000000000001";

interface Props { readOnly?: boolean; }

export default function PipelineStagesManagement({ readOnly }: Props) {
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#3b82f6");
  const [newIsWin, setNewIsWin] = useState(false);
  const [newIsLoss, setNewIsLoss] = useState(false);
  const [editing, setEditing] = useState<PipelineStage | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const load = async () => {
    const { data } = await supabase.from("pipeline_stages").select("*").eq("pipeline_id", PIPELINE_ID).order("sort_order");
    setStages((data as any) ?? []);
  };
  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await supabase.from("pipeline_stages").insert({
      pipeline_id: PIPELINE_ID, name: newName, color: newColor,
      is_win: newIsWin, is_loss: newIsLoss, sort_order: stages.length,
    });
    setNewName(""); setNewColor("#3b82f6"); setNewIsWin(false); setNewIsLoss(false);
    setAddOpen(false); load(); toast({ title: "Etap dodany" });
  };

  const handleDelete = async (id: string) => {
    await supabase.from("pipeline_stages").delete().eq("id", id);
    load(); toast({ title: "Etap usunięty" });
  };

  const handleEdit = (s: PipelineStage) => { setEditing(s); setEditName(s.name); setEditColor(s.color); };
  const handleSaveEdit = async () => {
    if (!editing || !editName.trim()) return;
    await supabase.from("pipeline_stages").update({ name: editName, color: editColor }).eq("id", editing.id);
    setEditing(null); load(); toast({ title: "Etap zaktualizowany" });
  };

  const handleDragStart = (idx: number) => setDragIdx(idx);
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    const r = [...stages]; const [m] = r.splice(dragIdx, 1); r.splice(idx, 0, m);
    setStages(r); setDragIdx(idx);
  };
  const handleDragEnd = async () => {
    setDragIdx(null);
    await Promise.all(stages.map((s, i) => supabase.from("pipeline_stages").update({ sort_order: i }).eq("id", s.id)));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Etapy lejka sprzedaży</h2>
        {!readOnly && <Button onClick={() => setAddOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> Dodaj etap</Button>}
      </div>
      <div className="space-y-2">
        {stages.map((s, idx) => (
          <Card key={s.id} className={`border-border/50 transition-opacity ${dragIdx === idx ? "opacity-50" : ""}`}
            draggable={!readOnly} onDragStart={() => handleDragStart(idx)} onDragOver={e => handleDragOver(e, idx)} onDragEnd={handleDragEnd}>
            <CardContent className="p-3 flex items-center gap-3">
              {!readOnly && <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab flex-shrink-0" />}
              <div className="h-4 w-4 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
              <span className="font-medium text-sm flex-1">{s.name}</span>
              {s.is_win && <span className="text-[10px] px-2 py-0.5 rounded-full bg-success/10 text-success border border-success/30">Wygrana</span>}
              {s.is_loss && <span className="text-[10px] px-2 py-0.5 rounded-full bg-destructive/10 text-destructive border border-destructive/30">Przegrana</span>}
              {!readOnly && (
                <>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(s)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(s.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </>
              )}
            </CardContent>
          </Card>
        ))}
        {stages.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak etapów.</p>}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Dodaj nowy etap</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa etapu</Label><Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="np. Kontakt, Wizja lokalna..." /></div>
            <div className="space-y-1">
              <Label>Kolor</Label>
              <div className="flex items-center gap-2">
                <input type="color" value={newColor} onChange={e => setNewColor(e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
                <Input value={newColor} onChange={e => setNewColor(e.target.value)} className="flex-1" />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2"><Switch checked={newIsWin} onCheckedChange={v => { setNewIsWin(v); if (v) setNewIsLoss(false); }} /><Label className="text-sm">Etap wygranej</Label></div>
              <div className="flex items-center gap-2"><Switch checked={newIsLoss} onCheckedChange={v => { setNewIsLoss(v); if (v) setNewIsWin(false); }} /><Label className="text-sm">Etap przegranej</Label></div>
            </div>
            <Button onClick={handleAdd} className="w-full" disabled={!newName.trim()}>Dodaj etap</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edytuj etap</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa etapu</Label><Input value={editName} onChange={e => setEditName(e.target.value)} /></div>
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
