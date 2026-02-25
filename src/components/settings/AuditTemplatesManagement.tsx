import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, Pencil, ClipboardList, ChevronDown, ChevronUp, Copy, Info, ListChecks, Save } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface AuditField {
  id: string;
  template_id: string;
  key: string;
  label: string;
  field_type: string;
  required: boolean;
  is_active: boolean;
  sort_order: number;
  options_json: string[] | null;
}

interface AuditTemplate {
  id: string;
  name: string;
  description: string | null;
  scope_type_ids: string[];
  payment_types: string[];
  building_types: string[];
  is_active: boolean;
  sort_order: number;
  version: number;
  parent_template_id: string | null;
}

interface ScopeTypeDef {
  id: string;
  name: string;
  color: string;
}

const FIELD_TYPE_LABELS: Record<string, string> = {
  text: "Tekst",
  number: "Liczba",
  date: "Data",
  date_range: "Zakres dat",
  select: "Pole wyboru",
  checklist: "Checklista",
  checkbox: "Checkbox",
  textarea: "Tekst wieloliniowy",
};

export default function AuditTemplatesManagement() {
  const [templates, setTemplates] = useState<AuditTemplate[]>([]);
  const [scopeTypes, setScopeTypes] = useState<ScopeTypeDef[]>([]);
  const [loading, setLoading] = useState(true);

  // Editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<AuditTemplate | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [selectedPaymentTypes, setSelectedPaymentTypes] = useState<string[]>([]);
  const [selectedBuildingTypes, setSelectedBuildingTypes] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);

  // Fields (loaded from audit_fields table)
  const [fields, setFields] = useState<AuditField[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState(false);

  // New field form
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState("text");
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldOptions, setNewFieldOptions] = useState("");

  // Expanded field for inline editing
  const [expandedFieldId, setExpandedFieldId] = useState<string | null>(null);

  // Field counts per template (for list display)
  const [fieldCounts, setFieldCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    const [tRes, sRes] = await Promise.all([
      supabase.from("audit_template_definitions").select("*").is("parent_template_id", null).order("sort_order"),
      supabase.from("scope_type_definitions").select("*").eq("is_active", true).order("sort_order"),
    ]);
    const temps = (tRes.data as any) ?? [];
    setTemplates(temps);
    setScopeTypes((sRes.data as any) ?? []);

    // Load field counts
    if (temps.length > 0) {
      const ids = temps.map((t: any) => t.id);
      const { data: allFields } = await supabase.from("audit_fields").select("id, template_id").eq("is_active", true).in("template_id", ids);
      const counts: Record<string, number> = {};
      (allFields ?? []).forEach((f: any) => {
        counts[f.template_id] = (counts[f.template_id] || 0) + 1;
      });
      setFieldCounts(counts);
    }

    setLoading(false);
  };

  const loadFields = async (templateId: string) => {
    setFieldsLoading(true);
    const { data } = await supabase.from("audit_fields").select("*").eq("template_id", templateId).order("sort_order");
    setFields((data as any) ?? []);
    setFieldsLoading(false);
  };

  const openNew = () => {
    setEditingTemplate(null);
    setName("");
    setDescription("");
    setSelectedScopes([]);
    setSelectedPaymentTypes([]);
    setSelectedBuildingTypes([]);
    setIsActive(true);
    setFields([]);
    setEditorOpen(true);
  };

  const openEdit = async (t: AuditTemplate) => {
    setEditingTemplate(t);
    setName(t.name);
    setDescription(t.description ?? "");
    setSelectedScopes(t.scope_type_ids ?? []);
    setSelectedPaymentTypes(t.payment_types ?? []);
    setSelectedBuildingTypes(t.building_types ?? []);
    setIsActive(t.is_active);
    setEditorOpen(true);
    await loadFields(t.id);
  };

  const handleSaveInfo = async () => {
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      scope_type_ids: selectedScopes,
      payment_types: selectedPaymentTypes,
      building_types: selectedBuildingTypes,
      is_active: isActive,
    };

    if (editingTemplate) {
      await supabase.from("audit_template_definitions").update(payload).eq("id", editingTemplate.id);
      toast({ title: "Szablon zaktualizowany" });
    } else {
      const { data } = await supabase.from("audit_template_definitions").insert({ ...payload, sort_order: templates.length, fields: [] } as any).select("*").single();
      if (data) {
        setEditingTemplate(data as any);
      }
      toast({ title: "Szablon utworzony" });
    }
    loadAll();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("audit_fields").delete().eq("template_id", id);
    await supabase.from("audit_template_definitions").delete().eq("id", id);
    loadAll();
    toast({ title: "Szablon usunięty" });
  };

  const handleDuplicate = async (t: AuditTemplate) => {
    const { data: newTemplate } = await supabase.from("audit_template_definitions").insert({
      name: `${t.name} (kopia)`,
      description: t.description,
      scope_type_ids: t.scope_type_ids,
      payment_types: t.payment_types,
      building_types: t.building_types,
      is_active: true,
      sort_order: templates.length,
      fields: [],
    } as any).select("*").single();

    if (newTemplate) {
      // Copy fields
      const { data: srcFields } = await supabase.from("audit_fields").select("*").eq("template_id", t.id).order("sort_order");
      if (srcFields && srcFields.length > 0) {
        const newFields = srcFields.map((f: any) => ({
          template_id: (newTemplate as any).id,
          key: f.key,
          label: f.label,
          field_type: f.field_type,
          required: f.required,
          is_active: f.is_active,
          sort_order: f.sort_order,
          options_json: f.options_json,
        }));
        await supabase.from("audit_fields").insert(newFields);
      }
    }
    loadAll();
    toast({ title: "Szablon zduplikowany" });
  };

  // Field CRUD (persisted immediately to DB)
  const addField = async () => {
    if (!newFieldLabel.trim() || !editingTemplate) return;
    const key = newFieldLabel.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "");
    const optionsArr = (newFieldType === "select" || newFieldType === "checklist") && newFieldOptions.trim()
      ? newFieldOptions.split(",").map(o => o.trim()).filter(Boolean)
      : null;

    const { data, error } = await supabase.from("audit_fields").insert({
      template_id: editingTemplate.id,
      key: key || `field_${Date.now()}`,
      label: newFieldLabel.trim(),
      field_type: newFieldType,
      required: newFieldRequired,
      sort_order: fields.length,
      options_json: optionsArr,
    }).select("*").single();

    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
      return;
    }
    if (data) setFields(prev => [...prev, data as any]);
    setNewFieldLabel("");
    setNewFieldType("text");
    setNewFieldRequired(false);
    setNewFieldOptions("");
    loadAll(); // refresh counts
  };

  const updateField = async (fieldId: string, updates: Partial<AuditField>) => {
    setFields(prev => prev.map(f => f.id === fieldId ? { ...f, ...updates } : f));
    await supabase.from("audit_fields").update(updates).eq("id", fieldId);
  };

  const deactivateField = async (fieldId: string) => {
    await supabase.from("audit_fields").update({ is_active: false }).eq("id", fieldId);
    setFields(prev => prev.map(f => f.id === fieldId ? { ...f, is_active: false } : f));
    loadAll();
  };

  const moveField = async (index: number, direction: "up" | "down") => {
    const activeFields = fields.filter(f => f.is_active);
    const swapIdx = direction === "up" ? index - 1 : index + 1;
    if (swapIdx < 0 || swapIdx >= activeFields.length) return;

    const newFields = [...activeFields];
    [newFields[index], newFields[swapIdx]] = [newFields[swapIdx], newFields[index]];

    // Update sort_order in DB
    const updates = newFields.map((f, i) => supabase.from("audit_fields").update({ sort_order: i }).eq("id", f.id));
    await Promise.all(updates);

    setFields(prev => {
      const inactive = prev.filter(f => !f.is_active);
      return [...newFields.map((f, i) => ({ ...f, sort_order: i })), ...inactive];
    });
  };

  const toggleScope = (scopeId: string) => {
    setSelectedScopes(prev =>
      prev.includes(scopeId) ? prev.filter(s => s !== scopeId) : [...prev, scopeId]
    );
  };

  const activeFields = fields.filter(f => f.is_active);
  const inactiveFields = fields.filter(f => !f.is_active);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Szablony audytów</h2>
          <p className="text-sm text-muted-foreground">Twórz szablony audytów z własnymi polami. Pola zapisywane są natychmiast.</p>
        </div>
        <Button onClick={openNew} className="gap-1.5"><Plus className="h-4 w-4" /> Nowy szablon</Button>
      </div>

      {/* Templates list */}
      <div className="space-y-2">
        {templates.map(t => {
          const linkedScopes = scopeTypes.filter(s => (t.scope_type_ids ?? []).includes(s.id));
          const fCount = fieldCounts[t.id] || 0;
          return (
            <Card key={t.id} className={`border-border/50 ${!t.is_active ? "opacity-50" : ""}`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <ClipboardList className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-sm">{t.name}</h3>
                      {!t.is_active && <Badge variant="secondary" className="text-[10px]">Nieaktywny</Badge>}
                      <Badge variant="outline" className="text-[10px]">v{t.version}</Badge>
                    </div>
                    {t.description && <p className="text-xs text-muted-foreground mt-0.5">{t.description}</p>}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[10px] text-muted-foreground">{fCount} {fCount === 1 ? "pole" : "pól"}</span>
                      {linkedScopes.length > 0 && (
                        <>
                          <span className="text-muted-foreground">·</span>
                          {linkedScopes.map(s => (
                            <Badge key={s.id} variant="outline" className="text-[10px] px-1.5 py-0" style={{ borderColor: s.color, color: s.color }}>
                              {s.name}
                            </Badge>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDuplicate(t)} title="Duplikuj">
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(t)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(t.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {templates.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">Brak szablonów audytów. Kliknij "Nowy szablon" aby dodać pierwszy.</p>
        )}
      </div>

      {/* Editor Dialog with Tabs */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? `Edytuj: ${editingTemplate.name}` : "Nowy szablon audytu"}</DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="info">
            <TabsList className="w-full">
              <TabsTrigger value="info" className="gap-1 flex-1"><Info className="h-3.5 w-3.5" /> Info</TabsTrigger>
              <TabsTrigger value="fields" className="gap-1 flex-1" disabled={!editingTemplate}>
                <ListChecks className="h-3.5 w-3.5" /> Pola ({activeFields.length})
              </TabsTrigger>
            </TabsList>

            {/* Tab: Info */}
            <TabsContent value="info" className="space-y-4 mt-4">
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>Nazwa szablonu</Label>
                  <Input value={name} onChange={e => setName(e.target.value)} placeholder="np. Audyt energetyczny..." />
                </div>
                <div className="space-y-1">
                  <Label>Opis (opcjonalny)</Label>
                  <Textarea value={description} onChange={e => setDescription(e.target.value)} rows={2} />
                </div>
                <div className="flex items-center justify-between">
                  <Label>Aktywny</Label>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </div>
              </div>

              {/* Scope types */}
              <div className="space-y-2">
                <Label>Powiązane typy zakresu</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-lg min-h-[40px]">
                  {scopeTypes.map(s => (
                    <label key={s.id} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs cursor-pointer border transition-colors ${selectedScopes.includes(s.id) ? "bg-primary/10 border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
                      <Checkbox checked={selectedScopes.includes(s.id)} onCheckedChange={() => toggleScope(s.id)} className="h-3 w-3" />
                      {s.name}
                    </label>
                  ))}
                </div>
              </div>

              {/* Payment types */}
              <div className="space-y-2">
                <Label>Powiązane typy finansowania</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-lg min-h-[40px]">
                  {[{ value: "gotowka", label: "💵 Gotówka" }, { value: "dotacja", label: "📋 Dotacja" }].map(pt => (
                    <label key={pt.value} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs cursor-pointer border transition-colors ${selectedPaymentTypes.includes(pt.value) ? "bg-primary/10 border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
                      <Checkbox checked={selectedPaymentTypes.includes(pt.value)} onCheckedChange={() => setSelectedPaymentTypes(prev => prev.includes(pt.value) ? prev.filter(s => s !== pt.value) : [...prev, pt.value])} className="h-3 w-3" />
                      {pt.label}
                    </label>
                  ))}
                </div>
              </div>

              {/* Building types */}
              <div className="space-y-2">
                <Label>Powiązane typy budynku</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-lg min-h-[40px]">
                  {[{ value: "nowy_budynek", label: "🏗️ Nowy budynek" }, { value: "modernizacja", label: "🔧 Modernizacja" }].map(bt => (
                    <label key={bt.value} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs cursor-pointer border transition-colors ${selectedBuildingTypes.includes(bt.value) ? "bg-primary/10 border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
                      <Checkbox checked={selectedBuildingTypes.includes(bt.value)} onCheckedChange={() => setSelectedBuildingTypes(prev => prev.includes(bt.value) ? prev.filter(s => s !== bt.value) : [...prev, bt.value])} className="h-3 w-3" />
                      {bt.label}
                    </label>
                  ))}
                </div>
              </div>

              <Button onClick={handleSaveInfo} className="w-full gap-1.5" disabled={!name.trim()}>
                <Save className="h-4 w-4" /> {editingTemplate ? "Zapisz info" : "Utwórz szablon"}
              </Button>
            </TabsContent>

            {/* Tab: Fields */}
            <TabsContent value="fields" className="space-y-4 mt-4">
              {fieldsLoading ? (
                <p className="text-sm text-muted-foreground">Ładowanie pól...</p>
              ) : (
                <>
                  {/* Active fields */}
                  <div className="space-y-2">
                    {activeFields.map((field, idx) => (
                      <Card key={field.id} className="border-border/50">
                        <CardContent className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="flex flex-col gap-0.5">
                              <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => moveField(idx, "up")} disabled={idx === 0}>
                                <ChevronUp className="h-3 w-3" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => moveField(idx, "down")} disabled={idx === activeFields.length - 1}>
                                <ChevronDown className="h-3 w-3" />
                              </Button>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">{field.label}</span>
                                <Badge variant="secondary" className="text-[10px]">{FIELD_TYPE_LABELS[field.field_type] || field.field_type}</Badge>
                                {field.required && <Badge variant="outline" className="text-[10px] border-destructive/50 text-destructive">Wymagane</Badge>}
                              </div>
                              {field.options_json && (field.options_json as any[]).length > 0 && (
                                <p className="text-[10px] text-muted-foreground mt-0.5">Opcje: {(field.options_json as any[]).join(", ")}</p>
                              )}
                            </div>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setExpandedFieldId(expandedFieldId === field.id ? null : field.id)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deactivateField(field.id)} title="Dezaktywuj pole">
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>

                          {/* Inline edit */}
                          {expandedFieldId === field.id && (
                            <div className="mt-3 pt-3 border-t space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <Label className="text-xs">Etykieta</Label>
                                  <Input value={field.label} onChange={e => updateField(field.id, { label: e.target.value })} />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs">Typ</Label>
                                  <Select value={field.field_type} onValueChange={v => updateField(field.id, { field_type: v })}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      {Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                              {(field.field_type === "select" || field.field_type === "checklist") && (
                                <div className="space-y-1">
                                  <Label className="text-xs">Opcje (oddzielone przecinkami)</Label>
                                  <Input
                                    value={((field.options_json as any[]) ?? []).join(", ")}
                                    onChange={e => updateField(field.id, { options_json: e.target.value.split(",").map(o => o.trim()).filter(Boolean) as any })}
                                  />
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <Checkbox checked={field.required} onCheckedChange={v => updateField(field.id, { required: !!v })} />
                                <Label className="text-xs">Pole wymagane</Label>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}

                    {activeFields.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">Brak pól. Dodaj pierwsze pole poniżej.</p>
                    )}
                  </div>

                  {/* Inactive fields */}
                  {inactiveFields.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground font-medium">Dezaktywowane pola ({inactiveFields.length})</p>
                      {inactiveFields.map(field => (
                        <Card key={field.id} className="border-border/50 opacity-50">
                          <CardContent className="p-3">
                            <div className="flex items-center gap-2">
                              <span className="text-sm line-through">{field.label}</span>
                              <Badge variant="secondary" className="text-[10px]">{FIELD_TYPE_LABELS[field.field_type]}</Badge>
                              <Button variant="ghost" size="sm" className="ml-auto text-xs h-6" onClick={() => updateField(field.id, { is_active: true })}>
                                Przywróć
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}

                  {/* Add new field */}
                  <Card className="border-dashed border-border">
                    <CardContent className="p-3 space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">Dodaj nowe pole</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-xs">Etykieta</Label>
                          <Input value={newFieldLabel} onChange={e => setNewFieldLabel(e.target.value)} placeholder="np. Grubość ścian" onKeyDown={e => e.key === "Enter" && addField()} />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Typ pola</Label>
                          <Select value={newFieldType} onValueChange={setNewFieldType}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      {(newFieldType === "select" || newFieldType === "checklist") && (
                        <div className="space-y-1">
                          <Label className="text-xs">Opcje (oddzielone przecinkami)</Label>
                          <Input value={newFieldOptions} onChange={e => setNewFieldOptions(e.target.value)} placeholder="np. Tak, Nie, Brak danych" />
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Checkbox checked={newFieldRequired} onCheckedChange={v => setNewFieldRequired(!!v)} />
                          <Label className="text-xs">Wymagane</Label>
                        </div>
                        <Button size="sm" onClick={addField} disabled={!newFieldLabel.trim()} className="gap-1.5">
                          <Plus className="h-3.5 w-3.5" /> Dodaj pole
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
