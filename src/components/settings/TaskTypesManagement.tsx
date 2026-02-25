import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Pencil, GripVertical, ChevronRight, ClipboardCheck, MousePointerClick, Paperclip } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface TaskTypeDef {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
  is_active: boolean;
  default_due_days: number | null;
  default_time: string | null;
  behavior: string;
  checklist_template_id: string | null;
}

interface ChecklistTemplate {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
}

interface ChecklistItem {
  id: string;
  template_id: string;
  label: string;
  is_required: boolean;
  is_active: boolean;
  sort_order: number;
}

interface Props { readOnly?: boolean; }

const BEHAVIOR_OPTIONS = [
  { value: "standard", label: "Standardowe", description: "Zamknij klikając checkbox", icon: MousePointerClick },
  { value: "checklist", label: "Checklista", description: "Otwiera modal z pozycjami checklisty", icon: ClipboardCheck },
  { value: "attachment", label: "Załącznik", description: "Otwiera okno dołączania plików", icon: Paperclip },
];

export default function TaskTypesManagement({ readOnly }: Props = {}) {
  const [types, setTypes] = useState<TaskTypeDef[]>([]);
  const [checklists, setChecklists] = useState<ChecklistTemplate[]>([]);
  
  // Add/Edit type dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<TaskTypeDef | null>(null);
  const [formName, setFormName] = useState("");
  const [formIcon, setFormIcon] = useState("📋");
  const [formDueDays, setFormDueDays] = useState("");
  const [formDefaultTime, setFormDefaultTime] = useState("09:00");
  const [formBehavior, setFormBehavior] = useState("standard");
  const [formChecklistId, setFormChecklistId] = useState<string>("");

  // Checklist management
  const [selectedChecklistId, setSelectedChecklistId] = useState<string | null>(null);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [tplDialogOpen, setTplDialogOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<ChecklistTemplate | null>(null);
  const [tplName, setTplName] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null);
  const [itemLabel, setItemLabel] = useState("");
  const [itemRequired, setItemRequired] = useState(true);

  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [itemDragIdx, setItemDragIdx] = useState<number | null>(null);

  const loadTypes = async () => {
    const { data } = await supabase.from("task_type_definitions").select("*").order("sort_order");
    setTypes((data as any) ?? []);
  };

  const loadChecklists = async () => {
    const { data } = await supabase.from("checklist_templates").select("*").order("sort_order");
    setChecklists((data as any[]) ?? []);
  };

  const loadChecklistItems = async (templateId: string) => {
    const { data } = await supabase.from("checklist_template_items").select("*").eq("template_id", templateId).order("sort_order");
    setChecklistItems((data as any[]) ?? []);
  };

  useEffect(() => { loadTypes(); loadChecklists(); }, []);
  useEffect(() => { if (selectedChecklistId) loadChecklistItems(selectedChecklistId); }, [selectedChecklistId]);

  // === Type CRUD ===
  const openAddType = () => {
    setEditingType(null);
    setFormName(""); setFormIcon("📋"); setFormDueDays(""); setFormDefaultTime("09:00");
    setFormBehavior("standard"); setFormChecklistId("");
    setDialogOpen(true);
  };

  const openEditType = (t: TaskTypeDef) => {
    setEditingType(t);
    setFormName(t.name);
    setFormIcon(t.icon);
    setFormDueDays(t.default_due_days?.toString() ?? "");
    setFormDefaultTime(t.default_time ?? "09:00");
    setFormBehavior(t.behavior || "standard");
    setFormChecklistId(t.checklist_template_id ?? "");
    setDialogOpen(true);
  };

  const saveType = async () => {
    if (!formName.trim()) return;
    const payload = {
      name: formName,
      icon: formIcon || "📋",
      default_due_days: formDueDays ? parseInt(formDueDays) : null,
      default_time: formDefaultTime || "09:00",
      behavior: formBehavior,
      checklist_template_id: formBehavior === "checklist" && formChecklistId ? formChecklistId : null,
    };
    if (editingType) {
      await supabase.from("task_type_definitions").update(payload as any).eq("id", editingType.id);
      toast({ title: "Typ działania zaktualizowany" });
    } else {
      await supabase.from("task_type_definitions").insert({ ...payload, sort_order: types.length } as any);
      toast({ title: "Typ działania dodany" });
    }
    setDialogOpen(false);
    loadTypes();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("task_type_definitions").update({ is_active: false } as any).eq("id", id);
    loadTypes();
    toast({ title: "Typ działania dezaktywowany" });
  };

  const toggleActive = async (id: string, val: boolean) => {
    await supabase.from("task_type_definitions").update({ is_active: val } as any).eq("id", id);
    loadTypes();
  };

  const handleDragStart = (idx: number) => setDragIdx(idx);
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === idx) return;
    const reordered = [...types];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(idx, 0, moved);
    setTypes(reordered);
    setDragIdx(idx);
  };
  const handleDragEnd = async () => {
    setDragIdx(null);
    await Promise.all(types.map((t, i) =>
      supabase.from("task_type_definitions").update({ sort_order: i } as any).eq("id", t.id)
    ));
  };

  // === Checklist Template CRUD ===
  const openAddTpl = () => { setEditingTpl(null); setTplName(""); setTplDesc(""); setTplDialogOpen(true); };
  const openEditTpl = (t: ChecklistTemplate) => { setEditingTpl(t); setTplName(t.name); setTplDesc(t.description || ""); setTplDialogOpen(true); };

  const saveTpl = async () => {
    if (!tplName.trim()) return;
    if (editingTpl) {
      await supabase.from("checklist_templates").update({ name: tplName, description: tplDesc || null } as any).eq("id", editingTpl.id);
      toast({ title: "Zaktualizowano checklistę" });
    } else {
      await supabase.from("checklist_templates").insert({ name: tplName, description: tplDesc || null, sort_order: checklists.length } as any);
      toast({ title: "Dodano checklistę" });
    }
    setTplDialogOpen(false);
    loadChecklists();
  };

  const toggleTplActive = async (id: string, val: boolean) => {
    await supabase.from("checklist_templates").update({ is_active: val } as any).eq("id", id);
    loadChecklists();
  };

  // === Checklist Item CRUD ===
  const openAddItem = () => { setEditingItem(null); setItemLabel(""); setItemRequired(true); setItemDialogOpen(true); };
  const openEditItem = (it: ChecklistItem) => { setEditingItem(it); setItemLabel(it.label); setItemRequired(it.is_required); setItemDialogOpen(true); };

  const saveItem = async () => {
    if (!itemLabel.trim() || !selectedChecklistId) return;
    if (editingItem) {
      await supabase.from("checklist_template_items").update({ label: itemLabel, is_required: itemRequired } as any).eq("id", editingItem.id);
      toast({ title: "Zaktualizowano pozycję" });
    } else {
      await supabase.from("checklist_template_items").insert({ template_id: selectedChecklistId, label: itemLabel, is_required: itemRequired, sort_order: checklistItems.length } as any);
      toast({ title: "Dodano pozycję" });
    }
    setItemDialogOpen(false);
    loadChecklistItems(selectedChecklistId);
  };

  const toggleItemActive = async (id: string, val: boolean) => {
    if (!selectedChecklistId) return;
    await supabase.from("checklist_template_items").update({ is_active: val } as any).eq("id", id);
    loadChecklistItems(selectedChecklistId);
  };

  const handleItemDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (itemDragIdx === null || itemDragIdx === idx) return;
    const reordered = [...checklistItems];
    const [moved] = reordered.splice(itemDragIdx, 1);
    reordered.splice(idx, 0, moved);
    setChecklistItems(reordered);
    setItemDragIdx(idx);
  };
  const handleItemDragEnd = async () => {
    setItemDragIdx(null);
    await Promise.all(checklistItems.map((it, i) =>
      supabase.from("checklist_template_items").update({ sort_order: i } as any).eq("id", it.id)
    ));
  };

  const getBehaviorBadge = (behavior: string) => {
    const opt = BEHAVIOR_OPTIONS.find(o => o.value === behavior);
    if (!opt || behavior === "standard") return null;
    const Icon = opt.icon;
    return (
      <Badge variant="secondary" className="text-[10px] gap-0.5 px-1.5 py-0">
        <Icon className="h-3 w-3" />
        {opt.label}
      </Badge>
    );
  };

  const getLinkedChecklist = (id: string | null) => {
    if (!id) return null;
    const tpl = checklists.find(c => c.id === id);
    return tpl ? tpl.name : null;
  };

  const selectedChecklist = checklists.find(t => t.id === selectedChecklistId);

  return (
    <div className="space-y-4">
      <Tabs defaultValue="types">
        <TabsList>
          <TabsTrigger value="types" className="gap-1 text-xs">Typy działań</TabsTrigger>
          <TabsTrigger value="checklists" className="gap-1 text-xs"><ClipboardCheck className="h-3.5 w-3.5" /> Szablony checklist</TabsTrigger>
        </TabsList>

        {/* === TYPY DZIAŁAŃ === */}
        <TabsContent value="types" className="mt-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Typy działań / zadań</h2>
                <p className="text-sm text-muted-foreground">Definiuj typy działań z zachowaniem: standardowe (zamknij klikiem), checklista (modal z pozycjami) lub załącznik (dołącz pliki).</p>
              </div>
              {!readOnly && <Button onClick={openAddType} className="gap-1.5"><Plus className="h-4 w-4" /> Dodaj typ</Button>}
            </div>

            <div className="space-y-2">
              {types.map((t, idx) => (
                <Card
                  key={t.id}
                  className={`border-border/50 transition-opacity ${dragIdx === idx ? "opacity-50" : ""} ${!t.is_active ? "opacity-60" : ""}`}
                  draggable={!readOnly}
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDragEnd={handleDragEnd}
                >
                  <CardContent className="p-3 flex items-center gap-3">
                    <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab flex-shrink-0" />
                    <span className="text-lg">{t.icon}</span>
                    <span className="font-medium text-sm flex-1">{t.name}</span>
                    {getBehaviorBadge(t.behavior)}
                    {t.behavior === "checklist" && t.checklist_template_id && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        📋 {getLinkedChecklist(t.checklist_template_id)}
                      </Badge>
                    )}
                    {t.default_due_days !== null && (
                      <span className="text-xs text-muted-foreground">+{t.default_due_days}d</span>
                    )}
                    {t.default_time && (
                      <span className="text-xs text-muted-foreground">{t.default_time}</span>
                    )}
                    {!readOnly && (
                      <>
                        <Switch checked={t.is_active} onCheckedChange={v => toggleActive(t.id, v)} />
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditType(t)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(t.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}
              {types.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak typów.</p>}
            </div>
          </div>
        </TabsContent>

        {/* === SZABLONY CHECKLIST === */}
        <TabsContent value="checklists" className="mt-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">Szablony checklist</h2>
                <p className="text-sm text-muted-foreground">Twórz szablony checklist, które możesz powiązać z typami działań o zachowaniu „Checklista".</p>
              </div>
              {!readOnly && <Button onClick={openAddTpl} className="gap-1.5"><Plus className="h-4 w-4" /> Nowa checklista</Button>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-4">
              {/* Checklist template list */}
              <div className="space-y-1.5">
                {checklists.map(t => (
                  <Card
                    key={t.id}
                    className={`cursor-pointer transition-colors ${selectedChecklistId === t.id ? "border-primary bg-primary/5" : "border-border/50"} ${!t.is_active ? "opacity-50" : ""}`}
                    onClick={() => setSelectedChecklistId(t.id)}
                  >
                    <CardContent className="p-3 flex items-center gap-2">
                      <span className="font-medium text-sm flex-1 truncate">{t.name}</span>
                      {!readOnly && <Switch checked={t.is_active} onCheckedChange={v => toggleTplActive(t.id, v)} onClick={e => e.stopPropagation()} />}
                      {!readOnly && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={e => { e.stopPropagation(); openEditTpl(t); }}><Pencil className="h-3 w-3" /></Button>}
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </CardContent>
                  </Card>
                ))}
                {checklists.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak checklist.</p>}
              </div>

              {/* Items panel */}
              <div>
                {selectedChecklist ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold text-sm">{selectedChecklist.name}</h3>
                        {selectedChecklist.description && <p className="text-xs text-muted-foreground">{selectedChecklist.description}</p>}
                      </div>
                      {!readOnly && <Button size="sm" onClick={openAddItem} className="gap-1"><Plus className="h-3.5 w-3.5" /> Dodaj pozycję</Button>}
                    </div>
                    <div className="space-y-1.5">
                      {checklistItems.map((it, idx) => (
                        <Card
                          key={it.id}
                          className={`border-border/50 ${itemDragIdx === idx ? "opacity-50" : ""} ${!it.is_active ? "opacity-50" : ""}`}
                          draggable={!readOnly}
                          onDragStart={() => setItemDragIdx(idx)}
                          onDragOver={e => handleItemDragOver(e, idx)}
                          onDragEnd={handleItemDragEnd}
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
                      {checklistItems.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Brak pozycji.</p>}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">
                    Wybierz checklistę z listy po lewej
                  </div>
                )}
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* === Type Add/Edit Dialog === */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editingType ? "Edytuj typ działania" : "Dodaj typ działania"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-[60px_1fr] gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Ikona</Label>
                <Input value={formIcon} onChange={e => setFormIcon(e.target.value)} className="text-center text-lg" maxLength={4} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nazwa</Label>
                <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="np. Wizyta, Przegląd..." />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Zachowanie po kliknięciu</Label>
              <div className="grid grid-cols-3 gap-2">
                {BEHAVIOR_OPTIONS.map(opt => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFormBehavior(opt.value)}
                      className={`flex flex-col items-center gap-1 p-3 rounded-lg border text-center transition-colors ${
                        formBehavior === opt.value
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="text-xs font-medium">{opt.label}</span>
                      <span className="text-[10px] text-muted-foreground leading-tight">{opt.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {formBehavior === "checklist" && (
              <div className="space-y-1">
                <Label className="text-xs">Powiązana checklista</Label>
                <Select value={formChecklistId} onValueChange={setFormChecklistId}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Wybierz szablon checklisty..." />
                  </SelectTrigger>
                  <SelectContent>
                    {checklists.filter(c => c.is_active).map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground">Kliknięcie w to działanie otworzy modal z pozycjami wybranej checklisty.</p>
              </div>
            )}

            {formBehavior === "attachment" && (
              <p className="text-xs text-muted-foreground bg-muted/50 p-2 rounded">
                Kliknięcie w to działanie otworzy okno do dołączania plików do transakcji/klienta.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Domyślny termin (dni)</Label>
                <Input type="number" min={0} value={formDueDays} onChange={e => setFormDueDays(e.target.value)} placeholder="np. 3" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Domyślna godzina</Label>
                <Input type="time" value={formDefaultTime} onChange={e => setFormDefaultTime(e.target.value)} />
              </div>
            </div>

            <Button onClick={saveType} className="w-full" disabled={!formName.trim()}>
              {editingType ? "Zapisz zmiany" : "Dodaj typ"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* === Checklist Template Dialog === */}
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

      {/* === Checklist Item Dialog === */}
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
