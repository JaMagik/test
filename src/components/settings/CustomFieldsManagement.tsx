import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface FieldDef {
  id: string; name: string; field_type: string; options: any;
  sort_order: number; is_active: boolean; show_on_card: boolean; show_inside: boolean;
}

const FIELD_TYPE_LABELS: Record<string, string> = {
  text: "Tekst", number: "Liczba", date: "Data", select: "Wybór", checkbox: "Checkbox", label: "Etykieta",
};

interface Props { readOnly?: boolean; }

export default function CustomFieldsManagement({ readOnly }: Props) {
  const [fields, setFields] = useState<FieldDef[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("text");

  const load = async () => {
    const { data } = await supabase.from("deal_custom_field_definitions").select("*").order("sort_order");
    setFields((data as any) ?? []);
  };
  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await supabase.from("deal_custom_field_definitions").insert({ name: newName, field_type: newType, sort_order: fields.length });
    setNewName(""); setNewType("text"); setAddOpen(false); load();
    toast({ title: "Pole dodane" });
  };

  const handleDelete = async (id: string) => {
    await supabase.from("deal_custom_field_definitions").delete().eq("id", id);
    load(); toast({ title: "Pole usunięte" });
  };

  const toggleField = async (id: string, key: "is_active" | "show_on_card" | "show_inside", value: boolean) => {
    await supabase.from("deal_custom_field_definitions").update({ [key]: value }).eq("id", id);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Pola niestandardowe transakcji</h2>
        {!readOnly && <Button onClick={() => setAddOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> Dodaj pole</Button>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map(field => (
          <Card key={field.id} className={`border-border/50 ${!field.is_active ? "opacity-50" : ""}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-sm">{field.name}</h3>
                  <p className="text-xs text-muted-foreground">{FIELD_TYPE_LABELS[field.field_type] ?? field.field_type}</p>
                </div>
                {!readOnly && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(field.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>}
              </div>
              {!readOnly ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between"><Label className="text-xs">Widoczne w karcie</Label><Switch checked={field.show_inside} onCheckedChange={v => toggleField(field.id, "show_inside", v)} /></div>
                  <div className="flex items-center justify-between"><Label className="text-xs">Na froncie karty</Label><Switch checked={field.show_on_card} onCheckedChange={v => toggleField(field.id, "show_on_card", v)} /></div>
                  <div className="flex items-center justify-between"><Label className="text-xs">Aktywne</Label><Switch checked={field.is_active} onCheckedChange={v => toggleField(field.id, "is_active", v)} /></div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 text-[10px]">
                  {field.show_inside && <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground">w karcie</span>}
                  {field.show_on_card && <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground">na froncie</span>}
                  {!field.is_active && <span className="px-1.5 py-0.5 rounded bg-destructive/10 text-destructive">nieaktywne</span>}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      {fields.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak pól niestandardowych.</p>}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Dodaj nowe pole transakcji</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1"><Label>Nazwa pola</Label><Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="np. Nr umowy, WOP2..." /></div>
            <div className="space-y-1">
              <Label>Typ pola</Label>
              <Select value={newType} onValueChange={setNewType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAdd} className="w-full" disabled={!newName.trim()}>Dodaj pole</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
