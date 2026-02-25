import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Pencil, Phone, Users, Mail, CheckSquare } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface DictRow { id: string; label: string; sort_order: number; is_active: boolean; }
interface OutcomeDef extends DictRow { activity_type: string; outcome_key: string; result_status: string; needs_follow_up: boolean; }

interface Props { readOnly?: boolean; }

const ACTIVITY_TYPES = [
  { key: "call", label: "Telefon", icon: Phone },
  { key: "meeting", label: "Spotkanie", icon: Users },
  { key: "email", label: "E-mail", icon: Mail },
  { key: "task", label: "Zadanie", icon: CheckSquare },
];

const STATUS_OPTIONS = [
  { value: "done", label: "Wykonane" },
  { value: "canceled", label: "Anulowane" },
  { value: "open", label: "Otwarte (przełożone)" },
];

type DictType = "outcomes" | "cancel_reasons" | "reschedule_reasons";

function DictSection({
  title, description, rows, readOnly,
  onAdd, onEdit, onDelete, onToggleActive,
}: {
  title: string;
  description: string;
  rows: DictRow[];
  readOnly: boolean;
  onAdd: (label: string) => void;
  onEdit: (id: string, label: string) => void;
  onDelete: (id: string) => void;
  onToggleActive: (id: string, active: boolean) => void;
}) {
  const [newLabel, setNewLabel] = useState("");
  const [editing, setEditing] = useState<DictRow | null>(null);
  const [editLabel, setEditLabel] = useState("");

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {!readOnly && (
        <div className="flex gap-2">
          <Input
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder="Nowa pozycja..."
            className="h-8 text-sm"
            onKeyDown={e => { if (e.key === "Enter" && newLabel.trim()) { onAdd(newLabel.trim()); setNewLabel(""); } }}
          />
          <Button size="sm" disabled={!newLabel.trim()} onClick={() => { onAdd(newLabel.trim()); setNewLabel(""); }} className="gap-1 h-8">
            <Plus className="h-3.5 w-3.5" /> Dodaj
          </Button>
        </div>
      )}
      <div className="space-y-1.5">
        {rows.length === 0 && <p className="text-xs text-muted-foreground italic py-2">Brak pozycji</p>}
        {rows.map(r => (
          <Card key={r.id} className={cn("border-border/50", !r.is_active && "opacity-50")}>
            <CardContent className="p-2.5 flex items-center gap-2">
              <span className="flex-1 text-sm">{r.label}</span>
              {!readOnly && (
                <div className="flex items-center gap-1">
                  <Switch
                    checked={r.is_active}
                    onCheckedChange={v => onToggleActive(r.id, v)}
                    className="scale-75"
                  />
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => { setEditing(r); setEditLabel(r.label); }}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onDelete(r.id)}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </div>
              )}
              {!r.is_active && <Badge variant="outline" className="text-[9px] h-4">nieaktywna</Badge>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Edytuj pozycję</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nazwa</Label>
              <Input value={editLabel} onChange={e => setEditLabel(e.target.value)} />
            </div>
            <Button className="w-full" disabled={!editLabel.trim()} onClick={() => { if (editing) { onEdit(editing.id, editLabel.trim()); setEditing(null); } }}>
              Zapisz
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { cn } from "@/lib/utils";

export default function ActivityDictionariesManagement({ readOnly = false }: Props) {
  const [activeType, setActiveType] = useState("call");
  const [outcomes, setOutcomes] = useState<OutcomeDef[]>([]);
  const [cancelReasons, setCancelReasons] = useState<DictRow[]>([]);
  const [rescheduleReasons, setRescheduleReasons] = useState<DictRow[]>([]);

  const load = async () => {
    const [o, c, r] = await Promise.all([
      supabase.from("activity_outcome_definitions" as any).select("*").eq("activity_type", activeType).order("sort_order"),
      supabase.from("activity_cancel_reason_definitions" as any).select("*").eq("activity_type", activeType).order("sort_order"),
      supabase.from("activity_reschedule_reason_definitions" as any).select("*").eq("activity_type", activeType).order("sort_order"),
    ]);
    setOutcomes((o.data as any) ?? []);
    setCancelReasons((c.data as any) ?? []);
    setRescheduleReasons((r.data as any) ?? []);
  };

  useEffect(() => { load(); }, [activeType]);

  const addOutcome = async (label: string) => {
    await supabase.from("activity_outcome_definitions" as any).insert({
      activity_type: activeType, outcome_key: label.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, ""),
      label, sort_order: outcomes.length, result_status: "done",
    });
    load(); toast({ title: "Dodano wynik" });
  };
  const editOutcome = async (id: string, label: string) => {
    await supabase.from("activity_outcome_definitions" as any).update({ label } as any).eq("id", id);
    load(); toast({ title: "Zaktualizowano" });
  };
  const deleteOutcome = async (id: string) => {
    await supabase.from("activity_outcome_definitions" as any).delete().eq("id", id);
    load(); toast({ title: "Usunięto" });
  };
  const toggleOutcome = async (id: string, active: boolean) => {
    await supabase.from("activity_outcome_definitions" as any).update({ is_active: active } as any).eq("id", id);
    load();
  };

  const addCancel = async (label: string) => {
    await supabase.from("activity_cancel_reason_definitions" as any).insert({
      activity_type: activeType, label, sort_order: cancelReasons.length,
    });
    load(); toast({ title: "Dodano powód anulowania" });
  };
  const editCancel = async (id: string, label: string) => {
    await supabase.from("activity_cancel_reason_definitions" as any).update({ label } as any).eq("id", id);
    load();
  };
  const deleteCancel = async (id: string) => {
    await supabase.from("activity_cancel_reason_definitions" as any).delete().eq("id", id);
    load();
  };
  const toggleCancel = async (id: string, active: boolean) => {
    await supabase.from("activity_cancel_reason_definitions" as any).update({ is_active: active } as any).eq("id", id);
    load();
  };

  const addReschedule = async (label: string) => {
    await supabase.from("activity_reschedule_reason_definitions" as any).insert({
      activity_type: activeType, label, sort_order: rescheduleReasons.length,
    });
    load(); toast({ title: "Dodano powód przełożenia" });
  };
  const editReschedule = async (id: string, label: string) => {
    await supabase.from("activity_reschedule_reason_definitions" as any).update({ label } as any).eq("id", id);
    load();
  };
  const deleteReschedule = async (id: string) => {
    await supabase.from("activity_reschedule_reason_definitions" as any).delete().eq("id", id);
    load();
  };
  const toggleReschedule = async (id: string, active: boolean) => {
    await supabase.from("activity_reschedule_reason_definitions" as any).update({ is_active: active } as any).eq("id", id);
    load();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Słowniki działań</h2>
        <p className="text-sm text-muted-foreground">Zarządzaj wynikami, powodami anulowania i przełożenia dla każdego typu działania.</p>
      </div>

      {/* Activity type tabs */}
      <Tabs value={activeType} onValueChange={setActiveType}>
        <TabsList>
          {ACTIVITY_TYPES.map(t => {
            const Icon = t.icon;
            return (
              <TabsTrigger key={t.key} value={t.key} className="gap-1.5 text-xs">
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {ACTIVITY_TYPES.map(t => (
          <TabsContent key={t.key} value={t.key} className="mt-4 space-y-6">
            <DictSection
              title="Wyniki"
              description="Opcje wyświetlane przy zamykaniu działania."
              rows={outcomes}
              readOnly={readOnly}
              onAdd={addOutcome}
              onEdit={editOutcome}
              onDelete={deleteOutcome}
              onToggleActive={toggleOutcome}
            />

            {(t.key === "meeting" || t.key === "call") && (
              <DictSection
                title="Powody anulowania"
                description="Lista powodów wymagana przy anulowaniu."
                rows={cancelReasons}
                readOnly={readOnly}
                onAdd={addCancel}
                onEdit={editCancel}
                onDelete={deleteCancel}
                onToggleActive={toggleCancel}
              />
            )}

            {(t.key === "meeting" || t.key === "call") && (
              <DictSection
                title="Powody przełożenia"
                description="Lista powodów przy przenoszeniu terminu."
                rows={rescheduleReasons}
                readOnly={readOnly}
                onAdd={addReschedule}
                onEdit={editReschedule}
                onDelete={deleteReschedule}
                onToggleActive={toggleReschedule}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
