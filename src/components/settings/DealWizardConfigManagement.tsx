import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronUp, ChevronDown, Save, User, FileText, ClipboardCheck, Activity, Eye, EyeOff, Asterisk } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useWizardConfig, type WizardConfig, type WizardFieldConfig, type WizardStepConfig } from "@/hooks/useWizardConfig";
import { supabase } from "@/integrations/supabase/client";

const STEP_ICONS: Record<string, any> = {
  client: User,
  deal: FileText,
  technical: ClipboardCheck,
  task: Activity,
};

const STEP_KEYS: Array<keyof WizardConfig["steps"]> = ["client", "deal", "technical", "task"];

export default function DealWizardConfigManagement() {
  const { config, loading, save } = useWizardConfig();
  const [localConfig, setLocalConfig] = useState<WizardConfig>(config);
  const [saving, setSaving] = useState(false);
  const [auditTemplates, setAuditTemplates] = useState<{ id: string; name: string }[]>([]);
  const [userGroups, setUserGroups] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!loading) setLocalConfig(config);
  }, [config, loading]);

  useEffect(() => {
    loadExtras();
  }, []);

  const loadExtras = async () => {
    const [atRes, ugRes] = await Promise.all([
      supabase.from("audit_template_definitions").select("id, name").eq("is_active", true).is("parent_template_id", null).order("sort_order"),
      supabase.from("user_groups").select("id, name").order("name"),
    ]);
    setAuditTemplates((atRes.data as any) ?? []);
    setUserGroups((ugRes.data as any) ?? []);
  };

  const updateStep = (stepKey: keyof WizardConfig["steps"], updates: Partial<WizardStepConfig>) => {
    setLocalConfig(prev => ({
      ...prev,
      steps: {
        ...prev.steps,
        [stepKey]: { ...prev.steps[stepKey], ...updates },
      },
    }));
  };

  const updateStepOption = (stepKey: keyof WizardConfig["steps"], optionKey: string, value: any) => {
    setLocalConfig(prev => ({
      ...prev,
      steps: {
        ...prev.steps,
        [stepKey]: {
          ...prev.steps[stepKey],
          options: { ...(prev.steps[stepKey].options ?? {}), [optionKey]: value },
        },
      },
    }));
  };

  const updateField = (stepKey: keyof WizardConfig["steps"], fieldIdx: number, updates: Partial<WizardFieldConfig>) => {
    setLocalConfig(prev => {
      const newFields = [...prev.steps[stepKey].fields];
      newFields[fieldIdx] = { ...newFields[fieldIdx], ...updates };
      return {
        ...prev,
        steps: {
          ...prev.steps,
          [stepKey]: { ...prev.steps[stepKey], fields: newFields },
        },
      };
    });
  };

  const moveField = (stepKey: keyof WizardConfig["steps"], idx: number, dir: "up" | "down") => {
    setLocalConfig(prev => {
      const newFields = [...prev.steps[stepKey].fields];
      const swapIdx = dir === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= newFields.length) return prev;
      [newFields[idx], newFields[swapIdx]] = [newFields[swapIdx], newFields[idx]];
      return {
        ...prev,
        steps: {
          ...prev.steps,
          [stepKey]: { ...prev.steps[stepKey], fields: newFields },
        },
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    await save(localConfig);
    setSaving(false);
    toast({ title: "Konfiguracja kreatora zapisana" });
  };

  const toggleTemplateId = (templateId: string) => {
    const current: string[] = localConfig.steps.technical.options?.defaultTemplateIds ?? [];
    const updated = current.includes(templateId)
      ? current.filter(id => id !== templateId)
      : [...current, templateId];
    updateStepOption("technical", "defaultTemplateIds", updated);
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie...</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Kreator transakcji</h2>
          <p className="text-sm text-muted-foreground">Konfiguruj kroki, pola, widoczność i wymagalność w kreatorze nowej transakcji.</p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="gap-1.5">
          <Save className="h-4 w-4" /> {saving ? "Zapisuję..." : "Zapisz"}
        </Button>
      </div>

      <Tabs defaultValue="client">
        <TabsList className="flex-wrap">
          {STEP_KEYS.map((key, i) => {
            const stepCfg = localConfig.steps[key];
            const Icon = STEP_ICONS[key];
            return (
              <TabsTrigger key={key} value={key} className="gap-1.5 text-xs">
                <Icon className="h-3.5 w-3.5" />
                Krok {i + 1}: {stepCfg.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {/* STEP: Client */}
        <TabsContent value="client" className="space-y-4 mt-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Label className="text-xs">Ścieżka „Nowy klient"</Label>
              <Switch
                checked={localConfig.steps.client.options?.showNewClient ?? true}
                onCheckedChange={v => updateStepOption("client", "showNewClient", v)}
              />
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs">Ścieżka „Z listy"</Label>
              <Switch
                checked={localConfig.steps.client.options?.showExisting ?? true}
                onCheckedChange={v => updateStepOption("client", "showExisting", v)}
              />
            </div>
          </div>
          <FieldsEditor
            fields={localConfig.steps.client.fields}
            onUpdateField={(idx, updates) => updateField("client", idx, updates)}
            onMoveField={(idx, dir) => moveField("client", idx, dir)}
          />
        </TabsContent>

        {/* STEP: Deal */}
        <TabsContent value="deal" className="space-y-4 mt-4">
          <FieldsEditor
            fields={localConfig.steps.deal.fields}
            onUpdateField={(idx, updates) => updateField("deal", idx, updates)}
            onMoveField={(idx, dir) => moveField("deal", idx, dir)}
          />
        </TabsContent>

        {/* STEP: Technical/Audit */}
        <TabsContent value="technical" className="space-y-4 mt-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Label>Pokazuj krok Audyt</Label>
                <Switch
                  checked={localConfig.steps.technical.options?.showStep ?? true}
                  onCheckedChange={v => updateStepOption("technical", "showStep", v)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Warunek wyświetlania</Label>
                <Select
                  value={localConfig.steps.technical.options?.condition ?? "dotacja"}
                  onValueChange={v => updateStepOption("technical", "condition", v)}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dotacja">Gdy finansowanie = Dotacja</SelectItem>
                    <SelectItem value="always">Zawsze</SelectItem>
                    <SelectItem value="never">Nigdy</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center justify-between">
                <Label>Audyt wymagany</Label>
                <Switch
                  checked={localConfig.steps.technical.options?.auditRequired ?? true}
                  onCheckedChange={v => updateStepOption("technical", "auditRequired", v)}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Domyślne szablony audytów</Label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-lg min-h-[40px]">
                  {auditTemplates.length === 0 && (
                    <span className="text-xs text-muted-foreground">Brak aktywnych szablonów</span>
                  )}
                  {auditTemplates.map(t => {
                    const selected = (localConfig.steps.technical.options?.defaultTemplateIds ?? []).includes(t.id);
                    return (
                      <label key={t.id} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs cursor-pointer border transition-colors ${selected ? "bg-primary/10 border-primary text-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}>
                        <Checkbox checked={selected} onCheckedChange={() => toggleTemplateId(t.id)} className="h-3 w-3" />
                        {t.name}
                      </label>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* STEP: Task */}
        <TabsContent value="task" className="space-y-4 mt-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Domyślny typ działania</Label>
                <Select
                  value={localConfig.steps.task.options?.defaultActivityType ?? "call"}
                  onValueChange={v => updateStepOption("task", "defaultActivityType", v)}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="call">📞 Telefon</SelectItem>
                    <SelectItem value="meeting">🤝 Spotkanie</SelectItem>
                    <SelectItem value="email">📧 Email</SelectItem>
                    <SelectItem value="task">📋 Zadanie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Domyślna grupa (przypisanie)</Label>
                <Select
                  value={localConfig.steps.task.options?.defaultGroupId ?? "none"}
                  onValueChange={v => updateStepOption("task", "defaultGroupId", v === "none" ? null : v)}
                >
                  <SelectTrigger><SelectValue placeholder="Bez grupy" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Bez grupy</SelectItem>
                    {userGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
          <FieldsEditor
            fields={localConfig.steps.task.fields}
            onUpdateField={(idx, updates) => updateField("task", idx, updates)}
            onMoveField={(idx, dir) => moveField("task", idx, dir)}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FieldsEditor({
  fields,
  onUpdateField,
  onMoveField,
}: {
  fields: WizardFieldConfig[];
  onUpdateField: (idx: number, updates: Partial<WizardFieldConfig>) => void;
  onMoveField: (idx: number, dir: "up" | "down") => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-semibold">Pola ({fields.length})</Label>
      {fields.map((field, idx) => (
        <Card key={field.key} className="border-border/50">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <div className="flex flex-col gap-0.5">
                <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onMoveField(idx, "up")} disabled={idx === 0}>
                  <ChevronUp className="h-3 w-3" />
                </Button>
                <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onMoveField(idx, "down")} disabled={idx === fields.length - 1}>
                  <ChevronDown className="h-3 w-3" />
                </Button>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{field.label}</span>
                  <Badge variant="outline" className="text-[10px]">{field.key}</Badge>
                  {field.required && <Badge variant="destructive" className="text-[10px]">Wymagane</Badge>}
                  {!field.visible && <Badge variant="secondary" className="text-[10px]">Ukryte</Badge>}
                </div>
                {field.hint && <p className="text-[10px] text-muted-foreground mt-0.5">{field.hint}</p>}
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1" title="Widoczne">
                  {field.visible ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                  <Switch checked={field.visible} onCheckedChange={v => onUpdateField(idx, { visible: v })} />
                </div>
                <div className="flex items-center gap-1" title="Wymagane">
                  <Asterisk className="h-3.5 w-3.5 text-destructive" />
                  <Switch checked={field.required} onCheckedChange={v => onUpdateField(idx, { required: v })} />
                </div>
              </div>
            </div>

            {/* Hint editor - inline */}
            <div className="mt-2">
              <Input
                value={field.hint}
                onChange={e => onUpdateField(idx, { hint: e.target.value })}
                placeholder="Opis pomocniczy (opcjonalnie)..."
                className="h-7 text-xs"
              />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
