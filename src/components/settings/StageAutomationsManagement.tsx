import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { FINANCING_TYPE_LABELS, type FinancingType } from "@/utils/financingDetection";

const ALL_FINANCING_TYPES: FinancingType[] = ['gotowka', 'dotacja_pit', 'dotacja_prefin'];

interface AutomationConfig {
  id: string;
  stage_id: string;
  automation_type: string;
  enabled: boolean;
  default_group_id: string | null;
  due_days: number;
  due_time: string;
}

interface ChecklistDef {
  id: string;
  automation_id: string;
  title: string;
  required: boolean;
  financing_types: string[];
  hint: string | null;
  sort_order: number;
  is_active: boolean;
}

interface TaskDef {
  id: string;
  automation_id: string;
  task_type: string;
  title: string | null;
  group_id: string | null;
  due_days: number;
  due_time: string;
  financing_types: string[];
  sort_order: number;
  is_active: boolean;
}

interface UserGroup {
  id: string;
  name: string;
}

interface Stage {
  id: string;
  name: string;
  sort_order: number;
}

export default function StageAutomationsManagement() {
  const [configs, setConfigs] = useState<AutomationConfig[]>([]);
  const [checklistDefs, setChecklistDefs] = useState<ChecklistDef[]>([]);
  const [taskDefs, setTaskDefs] = useState<TaskDef[]>([]);
  const [userGroups, setUserGroups] = useState<UserGroup[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [configsRes, groupsRes, stagesRes] = await Promise.all([
      supabase.from("stage_automation_config").select("*"),
      supabase.from("user_groups").select("id, name").order("name"),
      supabase.from("pipeline_stages").select("id, name, sort_order").eq("pipeline_id", "00000000-0000-0000-0000-000000000001").order("sort_order"),
    ]);
    const cfgs = (configsRes.data as any) ?? [];
    setConfigs(cfgs);
    setUserGroups((groupsRes.data as any) ?? []);
    setStages((stagesRes.data as any) ?? []);

    // Load definitions for each config
    const configIds = cfgs.map((c: any) => c.id);
    if (configIds.length > 0) {
      const [clRes, tdRes] = await Promise.all([
        supabase.from("stage_checklist_definitions").select("*").in("automation_id", configIds).order("sort_order"),
        supabase.from("stage_task_definitions").select("*").in("automation_id", configIds).order("sort_order"),
      ]);
      setChecklistDefs((clRes.data as any) ?? []);
      setTaskDefs((tdRes.data as any) ?? []);
    }
  };

  useEffect(() => { load(); }, []);

  const getConfigForStage = (stageName: string, type: string) => {
    const stage = stages.find(s => s.name === stageName);
    if (!stage) return null;
    return configs.find(c => c.stage_id === stage.id && c.automation_type === type) ?? null;
  };

  const toggleEnabled = async (configId: string, enabled: boolean) => {
    await supabase.from("stage_automation_config").update({ enabled }).eq("id", configId);
    setConfigs(prev => prev.map(c => c.id === configId ? { ...c, enabled } : c));
  };

  const updateConfig = async (configId: string, updates: Partial<AutomationConfig>) => {
    await supabase.from("stage_automation_config").update(updates as any).eq("id", configId);
    setConfigs(prev => prev.map(c => c.id === configId ? { ...c, ...updates } : c));
    toast({ title: "Zapisano" });
  };

  // Checklist CRUD
  const addChecklistItem = async (automationId: string) => {
    const maxSort = Math.max(0, ...checklistDefs.filter(d => d.automation_id === automationId).map(d => d.sort_order));
    const { data } = await supabase.from("stage_checklist_definitions").insert({
      automation_id: automationId,
      title: "Nowa pozycja",
      required: true,
      financing_types: ALL_FINANCING_TYPES,
      sort_order: maxSort + 1,
    }).select().single();
    if (data) setChecklistDefs(prev => [...prev, data as any]);
  };

  const updateChecklistItem = async (id: string, updates: Partial<ChecklistDef>) => {
    await supabase.from("stage_checklist_definitions").update(updates as any).eq("id", id);
    setChecklistDefs(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
  };

  const deleteChecklistItem = async (id: string) => {
    await supabase.from("stage_checklist_definitions").delete().eq("id", id);
    setChecklistDefs(prev => prev.filter(d => d.id !== id));
  };

  // Task CRUD
  const addTaskDef = async (automationId: string) => {
    const maxSort = Math.max(0, ...taskDefs.filter(d => d.automation_id === automationId).map(d => d.sort_order));
    const { data } = await supabase.from("stage_task_definitions").insert({
      automation_id: automationId,
      task_type: "task",
      title: "Nowe zadanie",
      due_days: 1,
      due_time: "09:00",
      financing_types: ALL_FINANCING_TYPES,
      sort_order: maxSort + 1,
    }).select().single();
    if (data) setTaskDefs(prev => [...prev, data as any]);
  };

  const updateTaskDef = async (id: string, updates: Partial<TaskDef>) => {
    await supabase.from("stage_task_definitions").update(updates as any).eq("id", id);
    setTaskDefs(prev => prev.map(d => d.id === id ? { ...d, ...updates } : d));
  };

  const deleteTaskDef = async (id: string) => {
    await supabase.from("stage_task_definitions").delete().eq("id", id);
    setTaskDefs(prev => prev.filter(d => d.id !== id));
  };

  const toggleFinancingType = (current: string[], ft: FinancingType): string[] => {
    return current.includes(ft) ? current.filter(t => t !== ft) : [...current, ft];
  };

  const checklistConfig = getConfigForStage("Wstępna akceptacja", "checklist");
  const tasksConfig = getConfigForStage("Gotowy do podpisania", "tasks");

  const checklistItems = checklistConfig ? checklistDefs.filter(d => d.automation_id === checklistConfig.id) : [];
  const taskItems = tasksConfig ? taskDefs.filter(d => d.automation_id === tasksConfig.id) : [];

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold">Automaty etapów</h2>

      {/* Wstępna akceptacja - Checklist */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Wstępna akceptacja → Checklista dokumentów</CardTitle>
            {checklistConfig && (
              <Switch
                checked={checklistConfig.enabled}
                onCheckedChange={(v) => toggleEnabled(checklistConfig.id, v)}
              />
            )}
          </div>
        </CardHeader>
        {checklistConfig?.enabled && (
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1">
                <Label className="text-xs">Przypisz do grupy</Label>
                <Select
                  value={checklistConfig.default_group_id ?? ""}
                  onValueChange={(v) => updateConfig(checklistConfig.id, { default_group_id: v || null })}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Wybierz grupę" />
                  </SelectTrigger>
                  <SelectContent>
                    {userGroups.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Termin (+dni)</Label>
                <Input
                  type="number"
                  min={0}
                  className="h-8 text-xs"
                  value={checklistConfig.due_days}
                  onChange={(e) => updateConfig(checklistConfig.id, { due_days: parseInt(e.target.value) || 0 })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Godzina</Label>
                <Input
                  type="time"
                  className="h-8 text-xs"
                  value={checklistConfig.due_time}
                  onChange={(e) => updateConfig(checklistConfig.id, { due_time: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Pozycje checklisty</Label>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => addChecklistItem(checklistConfig.id)}>
                  <Plus className="h-3 w-3" /> Dodaj
                </Button>
              </div>
              {checklistItems.map((item) => (
                <Card key={item.id} className="border-border/50">
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <Input
                        value={item.title}
                        onChange={(e) => updateChecklistItem(item.id, { title: e.target.value })}
                        className="h-8 text-xs flex-1"
                        onBlur={() => {}}
                      />
                      <div className="flex items-center gap-1">
                        <Checkbox
                          checked={item.required}
                          onCheckedChange={(v) => updateChecklistItem(item.id, { required: !!v })}
                        />
                        <span className="text-[10px] text-muted-foreground">Wymagane</span>
                      </div>
                      <Switch
                        checked={item.is_active}
                        onCheckedChange={(v) => updateChecklistItem(item.id, { is_active: v })}
                      />
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteChecklistItem(item.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-1 pl-6">
                      <span className="text-[10px] text-muted-foreground mr-1">Finansowanie:</span>
                      {ALL_FINANCING_TYPES.map(ft => (
                        <Badge
                          key={ft}
                          variant={(item.financing_types as string[]).includes(ft) ? "default" : "outline"}
                          className="text-[10px] cursor-pointer px-1.5 py-0"
                          onClick={() => updateChecklistItem(item.id, { financing_types: toggleFinancingType(item.financing_types as string[], ft) })}
                        >
                          {FINANCING_TYPE_LABELS[ft]}
                        </Badge>
                      ))}
                    </div>
                    {item.hint !== null && item.hint !== undefined && (
                      <Input
                        value={item.hint ?? ""}
                        onChange={(e) => updateChecklistItem(item.id, { hint: e.target.value || null })}
                        placeholder="Podpowiedź (opcjonalnie)"
                        className="h-7 text-[10px] pl-6"
                      />
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Gotowy do podpisania - Tasks */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Gotowy do podpisania → Zadania automatyczne</CardTitle>
            {tasksConfig && (
              <Switch
                checked={tasksConfig.enabled}
                onCheckedChange={(v) => toggleEnabled(tasksConfig.id, v)}
              />
            )}
          </div>
        </CardHeader>
        {tasksConfig?.enabled && (
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Definicje zadań</Label>
                <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => addTaskDef(tasksConfig.id)}>
                  <Plus className="h-3 w-3" /> Dodaj
                </Button>
              </div>
              {taskItems.map((item) => (
                <Card key={item.id} className="border-border/50">
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <Input
                        value={item.title ?? ""}
                        onChange={(e) => updateTaskDef(item.id, { title: e.target.value })}
                        placeholder="Tytuł zadania"
                        className="h-8 text-xs flex-1"
                      />
                      <Select
                        value={item.group_id ?? ""}
                        onValueChange={(v) => updateTaskDef(item.id, { group_id: v || null })}
                      >
                        <SelectTrigger className="h-8 text-xs w-32">
                          <SelectValue placeholder="Grupa" />
                        </SelectTrigger>
                        <SelectContent>
                          {userGroups.map(g => (
                            <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        min={0}
                        value={item.due_days}
                        onChange={(e) => updateTaskDef(item.id, { due_days: parseInt(e.target.value) || 0 })}
                        className="h-8 text-xs w-16"
                        title="Termin +dni"
                      />
                      <Input
                        type="time"
                        value={item.due_time}
                        onChange={(e) => updateTaskDef(item.id, { due_time: e.target.value })}
                        className="h-8 text-xs w-24"
                      />
                      <Switch
                        checked={item.is_active}
                        onCheckedChange={(v) => updateTaskDef(item.id, { is_active: v })}
                      />
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteTaskDef(item.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-1 pl-6">
                      <span className="text-[10px] text-muted-foreground mr-1">Finansowanie:</span>
                      {ALL_FINANCING_TYPES.map(ft => (
                        <Badge
                          key={ft}
                          variant={(item.financing_types as string[]).includes(ft) ? "default" : "outline"}
                          className="text-[10px] cursor-pointer px-1.5 py-0"
                          onClick={() => updateTaskDef(item.id, { financing_types: toggleFinancingType(item.financing_types as string[], ft) })}
                        >
                          {FINANCING_TYPE_LABELS[ft]}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        )}
      </Card>

      {!checklistConfig && !tasksConfig && (
        <p className="text-sm text-muted-foreground text-center py-8">
          Brak skonfigurowanych automatów. Upewnij się, że etapy "Wstępna akceptacja" i "Gotowy do podpisania" istnieją w lejku.
        </p>
      )}
    </div>
  );
}
