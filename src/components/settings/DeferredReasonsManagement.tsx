import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Pencil } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface Reason { id: string; name: string; sort_order: number; is_active: boolean; }

interface Props { readOnly?: boolean; }

export default function DeferredReasonsManagement({ readOnly }: Props) {
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<Reason | null>(null);
  const [editName, setEditName] = useState("");

  const load = async () => {
    const { data } = await supabase.from("deferred_reasons").select("*").order("sort_order");
    setReasons((data as any) ?? []);
  };
  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await supabase.from("deferred_reasons").insert({ name: newName, sort_order: reasons.length } as any);
    setNewName(""); load(); toast({ title: "Powód dodany" });
  };

  const handleDelete = async (id: string) => {
    await supabase.from("deferred_reasons").delete().eq("id", id);
    load(); toast({ title: "Powód usunięty" });
  };

  const handleEdit = (r: Reason) => { setEditing(r); setEditName(r.name); };
  const handleSaveEdit = async () => {
    if (!editing || !editName.trim()) return;
    await supabase.from("deferred_reasons").update({ name: editName } as any).eq("id", editing.id);
    setEditing(null); load(); toast({ title: "Powód zaktualizowany" });
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Powody odłożenia „Na później"</h2>
      <p className="text-sm text-muted-foreground">Lista powodów wyświetlana przy odkładaniu szansy na później.</p>
      {!readOnly && (
        <div className="flex gap-2">
          <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nowy powód..." onKeyDown={e => e.key === "Enter" && handleAdd()} />
          <Button onClick={handleAdd} disabled={!newName.trim()} className="gap-1.5"><Plus className="h-4 w-4" /> Dodaj</Button>
        </div>
      )}
      <div className="space-y-2">
        {reasons.map(r => (
          <Card key={r.id} className="border-border/50">
            <CardContent className="p-3 flex items-center gap-3">
              <span className="font-medium text-sm flex-1">{r.name}</span>
              {!readOnly && (
                <>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(r)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(r.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </>
              )}
            </CardContent>
          </Card>
        ))}
        {reasons.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak powodów.</p>}
      </div>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edytuj powód</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa</Label><Input value={editName} onChange={e => setEditName(e.target.value)} /></div>
            <Button onClick={handleSaveEdit} className="w-full" disabled={!editName.trim()}>Zapisz</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
