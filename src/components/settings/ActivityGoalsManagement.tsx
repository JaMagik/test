import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, GripVertical } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface GoalDef {
  id: string;
  label: string;
  activity_types: string[];
  sort_order: number;
  is_active: boolean;
}

const ACTIVITY_TYPE_OPTIONS = [
  { value: "call", label: "Telefon" },
  { value: "email", label: "E-mail" },
  { value: "meeting", label: "Spotkanie" },
];

interface Props {
  readOnly?: boolean;
}

export default function ActivityGoalsManagement({ readOnly }: Props) {
  const [goals, setGoals] = useState<GoalDef[]>([]);
  const [newLabel, setNewLabel] = useState("");

  const load = async () => {
    const { data } = await supabase
      .from("activity_goal_definitions")
      .select("*")
      .order("sort_order");
    setGoals((data as any[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!newLabel.trim()) return;
    const maxSort = goals.length > 0 ? Math.max(...goals.map(g => g.sort_order)) + 1 : 0;
    const { error } = await supabase.from("activity_goal_definitions").insert({
      label: newLabel.trim(),
      sort_order: maxSort,
      activity_types: ["call", "email", "meeting"],
    } as any);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
      return;
    }
    setNewLabel("");
    load();
    toast({ title: "Dodano cel" });
  };

  const handleToggleActive = async (id: string, current: boolean) => {
    await supabase.from("activity_goal_definitions").update({ is_active: !current } as any).eq("id", id);
    load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("activity_goal_definitions").delete().eq("id", id);
    load();
    toast({ title: "Usunięto" });
  };

  const handleRename = async (id: string, label: string) => {
    await supabase.from("activity_goal_definitions").update({ label } as any).eq("id", id);
    load();
  };

  const handleToggleType = async (id: string, types: string[], type: string) => {
    const newTypes = types.includes(type) ? types.filter(t => t !== type) : [...types, type];
    await supabase.from("activity_goal_definitions").update({ activity_types: newTypes } as any).eq("id", id);
    load();
  };

  const moveItem = async (idx: number, dir: -1 | 1) => {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= goals.length) return;
    const updates = [
      { id: goals[idx].id, sort_order: goals[newIdx].sort_order },
      { id: goals[newIdx].id, sort_order: goals[idx].sort_order },
    ];
    for (const u of updates) {
      await supabase.from("activity_goal_definitions").update({ sort_order: u.sort_order } as any).eq("id", u.id);
    }
    load();
  };

  return (
    <div className="space-y-4">
      <div className="text-sm font-medium">Cele działań</div>
      <p className="text-xs text-muted-foreground">
        Definiuj cele dostępne przy tworzeniu działań typu Telefon, E-mail, Spotkanie. 
        Cel automatycznie ustawia tytuł działania.
      </p>

      {!readOnly && (
        <div className="flex gap-2">
          <Input
            value={newLabel}
            onChange={e => setNewLabel(e.target.value)}
            placeholder="Nowy cel..."
            className="flex-1"
            onKeyDown={e => e.key === "Enter" && handleAdd()}
          />
          <Button onClick={handleAdd} size="sm" className="gap-1">
            <Plus className="h-3.5 w-3.5" /> Dodaj
          </Button>
        </div>
      )}

      <div className="space-y-1">
        {goals.map((g, idx) => (
          <div
            key={g.id}
            className="flex items-center gap-2 p-2 rounded-lg border border-border hover:bg-muted/50"
          >
            {!readOnly && (
              <div className="flex flex-col gap-0.5">
                <button
                  className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, -1)}
                >
                  <GripVertical className="h-3 w-3 rotate-180" />
                </button>
                <button
                  className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                  disabled={idx === goals.length - 1}
                  onClick={() => moveItem(idx, 1)}
                >
                  <GripVertical className="h-3 w-3" />
                </button>
              </div>
            )}

            <div className="flex-1 min-w-0">
              {readOnly ? (
                <span className="text-sm font-medium">{g.label}</span>
              ) : (
                <Input
                  defaultValue={g.label}
                  className="h-7 text-sm border-0 bg-transparent px-0 focus-visible:ring-0"
                  onBlur={e => {
                    if (e.target.value !== g.label) handleRename(g.id, e.target.value);
                  }}
                />
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {ACTIVITY_TYPE_OPTIONS.map(opt => (
                <label key={opt.value} className="flex items-center gap-1 cursor-pointer text-[10px]">
                  <Checkbox
                    checked={g.activity_types.includes(opt.value)}
                    disabled={readOnly}
                    onCheckedChange={() => handleToggleType(g.id, g.activity_types, opt.value)}
                    className="h-3 w-3"
                  />
                  {opt.label}
                </label>
              ))}
            </div>

            <Badge
              variant={g.is_active ? "default" : "secondary"}
              className="text-[9px] cursor-pointer select-none"
              onClick={() => !readOnly && handleToggleActive(g.id, g.is_active)}
            >
              {g.is_active ? "Aktywny" : "Nieaktywny"}
            </Badge>

            {!readOnly && (
              <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(g.id)}>
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        ))}
        {goals.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">Brak zdefiniowanych celów</p>
        )}
      </div>
    </div>
  );
}
