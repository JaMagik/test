import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Pencil, GripVertical, ChevronRight } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Template {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
}

interface Item {
  id: string;
  template_id: string;
  label: string;
  is_required: boolean;
  is_active: boolean;
  sort_order: number;
}

interface Props { readOnly?: boolean }

export default function ChecklistTemplatesManagement({ readOnly }: Props) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);

  // Template form
  const [tplDialogOpen, setTplDialogOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<Template | null>(null);
  const [tplName, setTplName] = useState("");
  const [tplDesc, setTplDesc] = useState("");

  // Item form
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [itemLabel, setItemLabel] = useState("");
  const [itemRequired, setItemRequired] = useState(true);

  const loadTemplates = async () => {
    const { data } = await supabase.from("checklist_templates").select("*").order("sort_order");
    setTemplates((data as any[]) ?? []);
  };

  const loadItems = async (templateId: string) => {
    const { data } = await supabase.from("checklist_template_items").select("*").eq("template_id", templateId).order("sort_order");
    setItems((data as any[]) ?? []);
  };

  useEffect(() => { loadTemplates(); }, []);
  useEffect(() => { if (selectedId) loadItems(selectedId); }, [selectedId]);

  // Template CRUD
  const openAddTpl = () => { setEditingTpl(null); setTplName(""); setTplDesc(""); setTplDialogOpen(true); };
  const openEditTpl = (t: Template) => { setEditingTpl(t); setTplName(t.name); setTplDesc(t.description || ""); setTplDialogOpen(true); };

  const saveTpl = async () => {
    if (!tplName.trim()) return;
    if (editingTpl) {
      await supabase.from("checklist_templates").update({ name: tplName, description: tplDesc || null } as any).eq("id", editingTpl.id);
      toast({ title: "Zaktualizowano checklistę" });
    } else {
      await supabase.from("checklist_templates").insert({ name: tplName, description: tplDesc || null, sort_order: templates.length } as any);
      toast({ title: "Dodano checklistę" });
    }
    setTplDialogOpen(false);
    loadTemplates();
  };

  const toggleTplActive = async (id: string, val: boolean) => {
    await supabase.from("checklist_templates").update({ is_active: val } as any).eq("id", id);
    loadTemplates();
  };

  // Item CRUD
  const openAddItem = () => { setEditingItem(null); setItemLabel(""); setItemRequired(true); setItemDialogOpen(true); };
  const openEditItem = (it: Item) => { setEditingItem(it); setItemLabel(it.label); setItemRequired(it.is_required); setItemDialogOpen(true); };

  const saveItem = async () => {
    if (!itemLabel.trim() || !selectedId) return;
    if (editingItem) {
      await supabase.from("checklist_template_items").update({ label: itemLabel, is_required: itemRequired } as any).eq("id", editingItem.id);
      toast({ title: "Zaktualizowano pozycję" });
    } else {
      await supabase.from("checklist_template_items").insert({ template_id: selectedId, label: itemLabel, is_required: itemRequired, sort_order: items.length } as any);
      toast({ title: "Dodano pozycję" });
    }
    setItemDialogOpen(false);
    loadItems(selectedId);
  };

  const toggleItemActive = async (id: string, val: boolean) => {
    if (!selectedId) return;
    await supabase.from("checklist_template_items").update({ is_active: val } as any).eq("id", id);
    loadItems(selectedId);
  };

  // Drag for items
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    const reordered = [...items];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(idx, 0, moved);
    setItems(reordered);
    setDragIdx(idx);
  };
  const handleDragEnd = async () => {
    setDragIdx(null);
    await Promise.all(items.map((it, i) =>
      supabase.from("checklist_template_items").update({ sort_order: i } as any).eq("id", it.id)
    ));
  };

  const selected = templates.find(t => t.id === selectedId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Checklisty</h2>
        {!readOnly && <Button onClick={openAddTpl} className="gap-1.5"><Plus className="h-4 w-4" /> Nowa checklista</Button>}
      </div>
      <p className="text-sm text-muted-foreground">Definiuj checklisty dokumentów używane jako typ działania. Pozycje checklisty można edytować po wybraniu szablonu.</p>

      <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-4">
        {/* Template list */}
        <div className="space-y-1.5">
          {templates.map(t => (
            <Card
              key={t.id}
              className={`cursor-pointer transition-colors ${selectedId === t.id ? "border-primary bg-primary/5" : "border-border/50"} ${!t.is_active ? "opacity-50" : ""}`}
              onClick={() => setSelectedId(t.id)}
            >
              <CardContent className="p-3 flex items-center gap-2">
                <span className="font-medium text-sm flex-1 truncate">{t.name}</span>
                {!readOnly && <Switch checked={t.is_active} onCheckedChange={v => { toggleTplActive(t.id, v); }} onClick={e => e.stopPropagation()} />}
                {!readOnly && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={e => { e.stopPropagation(); openEditTpl(t); }}><Pencil className="h-3 w-3" /></Button>}
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </CardContent>
            </Card>
          ))}
          {templates.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak checklist.</p>}
        </div>

        {/* Items panel */}
        <div>
          {selected ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-sm">{selected.name}</h3>
                  {selected.description && <p className="text-xs text-muted-foreground">{selected.description}</p>}
                </div>
                {!readOnly && <Button size="sm" onClick={openAddItem} className="gap-1"><Plus className="h-3.5 w-3.5" /> Dodaj pozycję</Button>}
              </div>
              <div className="space-y-1.5">
                {items.map((it, idx) => (
                  <Card
                    key={it.id}
                    className={`border-border/50 ${dragIdx === idx ? "opacity-50" : ""} ${!it.is_active ? "opacity-50" : ""}`}
                    draggable={!readOnly}
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={e => handleDragOver(e, idx)}
                    onDragEnd={handleDragEnd}
                  >
                    <CardContent className="p-2.5 flex items-center gap-2">
                      {!readOnly && <GripVertical className="h-3.5 w-3.5 text-muted-foreground cursor-grab shrink-0" />}
                      <span className="text-sm flex-1">{it.label}</span>
                      {it.is_required && <span className="text-[10px] text-destructive font-medium">Wymagane</span>}
                      {!readOnly && <Switch checked={it.is_active} onCheckedChange={v => toggleItemActive(it.id, v)} />}
                      {!readOnly && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEditItem(it)}><Pencil className="h-3 w-3" /></Button>}
                    </CardContent>
                  </Card>
                ))}
                {items.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak pozycji.</p>}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
              Wybierz checklistę z listy po lewej
            </div>
          )}
        </div>
      </div>

      {/* Template dialog */}
      <Dialog open={tplDialogOpen} onOpenChange={setTplDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingTpl ? "Edytuj checklistę" : "Nowa checklista"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nazwa</Label>
              <Input value={tplName} onChange={e => setTplName(e.target.value)} placeholder="np. Dokumenty wstępne" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Opis (opcjonalny)</Label>
              <Input value={tplDesc} onChange={e => setTplDesc(e.target.value)} placeholder="Krótki opis..." />
            </div>
            <Button onClick={saveTpl} className="w-full" disabled={!tplName.trim()}>
              {editingTpl ? "Zapisz zmiany" : "Dodaj"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Item dialog */}
      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingItem ? "Edytuj pozycję" : "Dodaj pozycję"}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nazwa pozycji</Label>
              <Input value={itemLabel} onChange={e => setItemLabel(e.target.value)} placeholder="np. Zaświadczenie o dochodach" />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={itemRequired} onCheckedChange={setItemRequired} />
              <Label className="text-xs">Wymagane</Label>
            </div>
            <Button onClick={saveItem} className="w-full" disabled={!itemLabel.trim()}>
              {editingItem ? "Zapisz zmiany" : "Dodaj pozycję"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
