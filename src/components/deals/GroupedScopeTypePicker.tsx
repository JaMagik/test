import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ScopeTypeDef {
  id: string;
  name: string;
  color: string;
  scope_group: string;
}

const GROUP_LABELS: Record<string, string> = {
  KAMAN_ENERGY: "Energy",
  KAMAN_NEST: "Nest",
  INNE: "Inne",
};

const GROUP_ORDER = ["KAMAN_ENERGY", "KAMAN_NEST", "INNE"];

interface GroupedScopeTypePickerProps {
  scopeTypeDefs: ScopeTypeDef[];
  selectedScopeTypes: string[];
  onToggle: (id: string) => void;
  compact?: boolean;
}

export default function GroupedScopeTypePicker({ scopeTypeDefs, selectedScopeTypes, onToggle, compact }: GroupedScopeTypePickerProps) {
  const [activeGroup, setActiveGroup] = useState<string>(() => {
    try {
      return localStorage.getItem("kaman_last_scope_group") || "KAMAN_ENERGY";
    } catch { return "KAMAN_ENERGY"; }
  });

  useEffect(() => {
    try { localStorage.setItem("kaman_last_scope_group", activeGroup); } catch {}
  }, [activeGroup]);

  const groups = GROUP_ORDER.filter(g => scopeTypeDefs.some(s => s.scope_group === g));
  const filteredDefs = scopeTypeDefs.filter(s => s.scope_group === activeGroup);

  if (compact) {
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-6 w-6 p-0 rounded-full text-xs flex-shrink-0">
            +
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[220px] p-2"
          align="start"
          side="bottom"
          onPointerDownOutside={(e) => e.preventDefault()}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="flex gap-1 mb-2">
            {groups.map(g => (
              <Button
                key={g}
                variant={activeGroup === g ? "default" : "outline"}
                size="sm"
                className="text-xs h-7 flex-1"
                onClick={() => setActiveGroup(g)}
              >
                {GROUP_LABELS[g] || g}
              </Button>
            ))}
          </div>
          <div className="max-h-[200px] overflow-y-auto overscroll-contain space-y-0.5">
            {filteredDefs.map(st => (
              <label key={st.id} className="flex items-center gap-2 cursor-pointer text-sm px-2 py-1.5 rounded-md hover:bg-muted transition-colors">
                <Checkbox
                  checked={selectedScopeTypes.includes(st.id)}
                  onCheckedChange={() => onToggle(st.id)}
                />
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                {st.name}
              </label>
            ))}
            {filteredDefs.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-3">Brak typów w tej grupie</p>
            )}
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-full justify-between h-auto min-h-[40px] font-normal">
          {selectedScopeTypes.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {selectedScopeTypes.map(id => {
                const st = scopeTypeDefs.find(s => s.id === id);
                if (!st) return null;
                return (
                  <Badge key={id} variant="secondary" className="text-xs gap-1">
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                    {st.name}
                  </Badge>
                );
              })}
            </div>
          ) : (
            <span className="text-muted-foreground">Wybierz typ zakresu...</span>
          )}
          <ChevronDown className="h-4 w-4 opacity-50 shrink-0 ml-2" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--radix-popover-trigger-width)] p-2"
        align="start"
        side="bottom"
        onPointerDownOutside={(e) => e.preventDefault()}
        onWheel={(e) => e.stopPropagation()}
      >
        <div className="flex gap-1 mb-2">
          {groups.map(g => (
            <Button
              key={g}
              variant={activeGroup === g ? "default" : "outline"}
              size="sm"
              className="text-xs h-7 flex-1"
              onClick={() => setActiveGroup(g)}
            >
              {GROUP_LABELS[g] || g}
            </Button>
          ))}
        </div>
        <div
          className="max-h-[250px] overflow-y-auto overscroll-contain space-y-0.5"
          style={{ willChange: 'scroll-position', WebkitOverflowScrolling: 'touch' }}
        >
          {filteredDefs.map(st => (
            <label key={st.id} className="flex items-center gap-2 cursor-pointer text-sm px-2 py-1.5 rounded-md hover:bg-muted transition-colors">
              <Checkbox
                checked={selectedScopeTypes.includes(st.id)}
                onCheckedChange={() => onToggle(st.id)}
              />
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
              {st.name}
            </label>
          ))}
          {filteredDefs.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-3">Brak typów w tej grupie</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
