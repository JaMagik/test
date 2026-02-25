import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Save, Trash2, ClipboardList, ChevronDown, ChevronUp, Download } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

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
  is_active: boolean;
  version: number;
  payment_types: string[];
  building_types: string[];
}

interface AuditInstance {
  id: string;
  deal_id: string;
  template_id: string;
  template_version: number;
  status: string;
  completed_at: string | null;
  created_by: string | null;
}

interface Props {
  dealId: string;
  scopeTypeIds?: string[];
}

export default function DealAuditTemplatesTab({ dealId, scopeTypeIds = [] }: Props) {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<AuditTemplate[]>([]);
  const [instances, setInstances] = useState<AuditInstance[]>([]);
  const [fieldsMap, setFieldsMap] = useState<Record<string, AuditField[]>>({});
  const [valuesMap, setValuesMap] = useState<Record<string, Record<string, any>>>({});
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadData(); }, [dealId]);

  const loadData = async () => {
    setLoading(true);
    const [tRes, iRes] = await Promise.all([
      supabase.from("audit_template_definitions").select("*").eq("is_active", true).is("parent_template_id", null).order("sort_order"),
      supabase.from("audit_instances").select("*").eq("deal_id", dealId).order("created_at"),
    ]);
    const temps = (tRes.data as any) ?? [];
    const insts = (iRes.data as any) ?? [];
    setTemplates(temps);
    setInstances(insts);

    // Load fields for all relevant templates
    const templateIds = [...new Set([...temps.map((t: any) => t.id), ...insts.map((i: any) => i.template_id)])];
    if (templateIds.length > 0) {
      const { data: allFields } = await supabase.from("audit_fields").select("*").in("template_id", templateIds).eq("is_active", true).order("sort_order");
      const fMap: Record<string, AuditField[]> = {};
      (allFields ?? []).forEach((f: any) => {
        if (!fMap[f.template_id]) fMap[f.template_id] = [];
        fMap[f.template_id].push(f);
      });
      setFieldsMap(fMap);
    }

    // Load values for all instances
    if (insts.length > 0) {
      const instIds = insts.map((i: any) => i.id);
      const { data: allValues } = await supabase.from("audit_values").select("*").in("instance_id", instIds);
      const vMap: Record<string, Record<string, any>> = {};
      insts.forEach((inst: any) => { vMap[inst.id] = {}; });
      (allValues ?? []).forEach((v: any) => {
        if (!vMap[v.instance_id]) vMap[v.instance_id] = {};
        vMap[v.instance_id][v.field_id] = v.value_json;
      });
      setValuesMap(vMap);
    }

    setLoading(false);
  };

  const suggestedTemplates = templates.filter(t =>
    (t.scope_type_ids ?? []).length === 0 || (t.scope_type_ids ?? []).some(s => scopeTypeIds.includes(s))
  );
  const otherTemplates = templates.filter(t =>
    (t.scope_type_ids ?? []).length > 0 && !(t.scope_type_ids ?? []).some(s => scopeTypeIds.includes(s))
  );
  const allAvailable = [...suggestedTemplates, ...otherTemplates];
  const addedTemplateIds = instances.map(i => i.template_id);
  const availableToAdd = allAvailable.filter(t => !addedTemplateIds.includes(t.id));

  const addInstance = async (template: AuditTemplate) => {
    const { data, error } = await supabase.from("audit_instances").insert({
      deal_id: dealId,
      template_id: template.id,
      template_version: template.version,
      status: "draft",
      created_by: user?.id,
    }).select("*").single();

    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
      return;
    }
    loadData();
    if (data) setExpandedId((data as any).id);
    toast({ title: "Audyt dodany" });
  };

  const removeInstance = async (instanceId: string) => {
    await supabase.from("audit_values").delete().eq("instance_id", instanceId);
    await supabase.from("audit_instances").delete().eq("id", instanceId);
    loadData();
    toast({ title: "Audyt usunięty" });
  };

  const updateValue = (instanceId: string, fieldId: string, value: any) => {
    setValuesMap(prev => ({
      ...prev,
      [instanceId]: { ...(prev[instanceId] ?? {}), [fieldId]: value },
    }));
  };

  const saveInstance = async (instanceId: string) => {
    setSaving(true);
    const vals = valuesMap[instanceId] ?? {};
    
    // Upsert all values
    const upserts = Object.entries(vals).map(([fieldId, val]) => ({
      instance_id: instanceId,
      field_id: fieldId,
      value_json: val,
    }));

    if (upserts.length > 0) {
      const { error } = await supabase.from("audit_values").upsert(upserts, { onConflict: "instance_id,field_id" });
      if (error) {
        toast({ title: "Błąd zapisu", description: error.message, variant: "destructive" });
        setSaving(false);
        return;
      }
    }

    setSaving(false);
    toast({ title: "Audyt zapisany" });
  };

  const toggleStatus = async (inst: AuditInstance) => {
    const newStatus = inst.status === "completed" ? "draft" : "completed";
    await supabase.from("audit_instances").update({
      status: newStatus,
      completed_at: newStatus === "completed" ? new Date().toISOString() : null,
    }).eq("id", inst.id);
    loadData();
  };

  const toggleChecklistItem = (instanceId: string, fieldId: string, option: string) => {
    const current: string[] = valuesMap[instanceId]?.[fieldId] ?? [];
    const updated = current.includes(option)
      ? current.filter(v => v !== option)
      : [...current, option];
    updateValue(instanceId, fieldId, updated);
  };

  const generatePdf = async (inst: AuditInstance) => {
    const template = templates.find(t => t.id === inst.template_id);
    if (!template) return;
    const fields = fieldsMap[inst.template_id] ?? [];
    const vals = valuesMap[inst.id] ?? {};

    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    let page = pdfDoc.addPage([595, 842]);
    let y = 800;
    const margin = 50;
    const lineHeight = 18;

    const addText = (text: string, size: number, isBold = false) => {
      if (y < 60) { page = pdfDoc.addPage([595, 842]); y = 800; }
      page.drawText(text, { x: margin, y, size, font: isBold ? fontBold : font, color: rgb(0.1, 0.1, 0.1) });
      y -= lineHeight;
    };

    addText(`Audyt: ${template.name}`, 16, true);
    y -= 5;
    addText(`Status: ${inst.status === "completed" ? "Ukończony" : "W trakcie"}`, 10);
    addText(`Data: ${new Date().toLocaleDateString("pl-PL")}`, 10);
    y -= 10;

    for (const field of fields) {
      const val = vals[field.id];
      let displayVal = "";
      if (val === undefined || val === null || val === "") displayVal = "—";
      else if (Array.isArray(val)) displayVal = val.join(", ");
      else if (typeof val === "object" && val.from) displayVal = `${val.from || "—"} — ${val.to || "—"}`;
      else if (typeof val === "boolean") displayVal = val ? "Tak" : "Nie";
      else displayVal = String(val);

      addText(`${field.label}:`, 10, true);
      const maxWidth = 495;
      const words = displayVal.split(" ");
      let line = "";
      for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;
        const width = font.widthOfTextAtSize(testLine, 10);
        if (width > maxWidth && line) { addText(`  ${line}`, 10); line = word; }
        else line = testLine;
      }
      if (line) addText(`  ${line}`, 10);
      y -= 3;
    }

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audyt_${template.name.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "PDF pobrany" });
  };

  const renderField = (field: AuditField, instanceId: string) => {
    const value = valuesMap[instanceId]?.[field.id];
    const opts = (field.options_json as string[]) ?? [];

    switch (field.field_type) {
      case "text":
        return <Input value={value ?? ""} onChange={e => updateValue(instanceId, field.id, e.target.value)} placeholder={field.label} />;
      case "number":
        return <Input type="number" value={value ?? ""} onChange={e => updateValue(instanceId, field.id, e.target.value)} />;
      case "date":
        return <Input type="date" value={value ?? ""} onChange={e => updateValue(instanceId, field.id, e.target.value)} />;
      case "date_range":
        return (
          <div className="flex gap-2 items-center">
            <Input type="date" value={value?.from ?? ""} onChange={e => updateValue(instanceId, field.id, { ...(value ?? {}), from: e.target.value })} />
            <span className="text-xs text-muted-foreground">—</span>
            <Input type="date" value={value?.to ?? ""} onChange={e => updateValue(instanceId, field.id, { ...(value ?? {}), to: e.target.value })} />
          </div>
        );
      case "select":
        return (
          <Select value={value ?? ""} onValueChange={v => updateValue(instanceId, field.id, v)}>
            <SelectTrigger><SelectValue placeholder="Wybierz..." /></SelectTrigger>
            <SelectContent>
              {opts.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
            </SelectContent>
          </Select>
        );
      case "checklist":
        return (
          <div className="flex flex-wrap gap-2 p-2 border rounded-lg min-h-[36px]">
            {opts.map(opt => (
              <label key={opt} className="flex items-center gap-1.5 cursor-pointer text-xs">
                <Checkbox checked={(value ?? []).includes(opt)} onCheckedChange={() => toggleChecklistItem(instanceId, field.id, opt)} />
                {opt}
              </label>
            ))}
          </div>
        );
      case "checkbox":
        return (
          <div className="flex items-center gap-2">
            <Checkbox checked={!!value} onCheckedChange={v => updateValue(instanceId, field.id, !!v)} />
            <span className="text-sm">{value ? "Tak" : "Nie"}</span>
          </div>
        );
      case "textarea":
        return <Textarea value={value ?? ""} onChange={e => updateValue(instanceId, field.id, e.target.value)} rows={2} />;
      default:
        return <Input value={value ?? ""} onChange={e => updateValue(instanceId, field.id, e.target.value)} />;
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie...</p>;

  return (
    <div className="space-y-4 mt-4">
      {instances.map(inst => {
        const template = templates.find(t => t.id === inst.template_id);
        if (!template) return null;
        const isExpanded = expandedId === inst.id;
        const fields = fieldsMap[inst.template_id] ?? [];

        return (
          <Card key={inst.id} className="border-border/50">
            <CardContent className="p-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-primary flex-shrink-0" />
                <span className="font-medium text-sm flex-1">{template.name}</span>
                <Badge variant={inst.status === "completed" ? "default" : "secondary"} className="text-[10px] cursor-pointer" onClick={() => toggleStatus(inst)}>
                  {inst.status === "completed" ? "✓ Ukończony" : "W trakcie"}
                </Badge>
                <Button variant="ghost" size="icon" className="h-7 w-7" title="Pobierz PDF" onClick={() => generatePdf(inst)}>
                  <Download className="h-3.5 w-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setExpandedId(isExpanded ? null : inst.id)}>
                  {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeInstance(inst.id)}>
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </div>

              {isExpanded && (
                <div className="mt-3 pt-3 border-t space-y-3">
                  {fields.map(field => (
                    <div key={field.id} className="space-y-1">
                      <Label className="text-xs">
                        {field.label}
                        {field.required && <span className="text-destructive ml-0.5">*</span>}
                      </Label>
                      {renderField(field, inst.id)}
                    </div>
                  ))}
                  {fields.length === 0 && (
                    <p className="text-xs text-muted-foreground">Ten szablon nie ma jeszcze pól. Dodaj je w ustawieniach.</p>
                  )}
                  <Button onClick={() => saveInstance(inst.id)} disabled={saving} size="sm" className="w-full gap-1.5">
                    <Save className="h-3.5 w-3.5" /> {saving ? "Zapisuję..." : "Zapisz"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {instances.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">Brak audytów dla tej transakcji.</p>
      )}

      {availableToAdd.length > 0 && (
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Dodaj audyt z szablonu:</Label>
          <div className="flex flex-wrap gap-2">
            {availableToAdd.map(t => {
              const isSuggested = suggestedTemplates.some(s => s.id === t.id);
              return (
                <Button key={t.id} variant={isSuggested ? "default" : "outline"} size="sm" className="gap-1.5 text-xs" onClick={() => addInstance(t)}>
                  <Plus className="h-3 w-3" /> {t.name}
                  {isSuggested && <Badge variant="secondary" className="text-[9px] ml-1 px-1">sugerowany</Badge>}
                </Button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
