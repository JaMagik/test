import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Switch } from "@/components/ui/switch";
import { Filter, Plus, X, Search, CalendarIcon } from "lucide-react";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfQuarter, endOfQuarter, startOfYear, endOfYear, subMonths, subWeeks, subQuarters, subYears, addMonths, addWeeks, addQuarters, addYears, subDays } from "date-fns";
import { pl } from "date-fns/locale";
import { cn } from "@/lib/utils";

// --- Types ---
export type FieldType = "text" | "number" | "date" | "select";

export interface FilterFieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
}

type TextOp = "contains" | "is" | "is_not" | "starts_with" | "is_empty" | "is_not_empty";
type NumberOp = "eq" | "gt" | "lt" | "gte" | "lte" | "is_empty" | "is_not_empty";
type DateOp = "is" | "is_not" | "before" | "after" | "on_or_before" | "on_or_after" | "between" | "is_empty" | "is_not_empty";
type SelectOp = "is" | "is_not" | "is_empty" | "is_not_empty";
type Operator = TextOp | NumberOp | DateOp | SelectOp;

export interface FilterCondition {
  id: string;
  fieldKey: string;
  operator: Operator;
  value: string;
  valueTo?: string; // for "between" date range
  useExactDate?: boolean; // toggle for date fields
}

const OPERATORS_BY_TYPE: Record<FieldType, { value: Operator; label: string }[]> = {
  text: [
    { value: "contains", label: "zawiera" },
    { value: "is", label: "jest" },
    { value: "is_not", label: "nie jest" },
    { value: "starts_with", label: "zaczyna się od" },
    { value: "is_empty", label: "jest pusty" },
    { value: "is_not_empty", label: "nie jest pusty" },
  ],
  number: [
    { value: "eq", label: "równe (=)" },
    { value: "gt", label: "większe niż (>)" },
    { value: "lt", label: "mniejsze niż (<)" },
    { value: "gte", label: "większe lub równe (≥)" },
    { value: "lte", label: "mniejsze lub równe (≤)" },
    { value: "is_empty", label: "jest pusty" },
    { value: "is_not_empty", label: "nie jest pusty" },
  ],
  date: [
    { value: "is", label: "jest" },
    { value: "is_not", label: "nie jest" },
    { value: "before", label: "jest przed" },
    { value: "after", label: "jest po" },
    { value: "on_or_before", label: "wynosi dokładnie lub przed" },
    { value: "on_or_after", label: "wynosi dokładnie lub po" },
    { value: "between", label: "w zakresie" },
    { value: "is_empty", label: "jest pusty" },
    { value: "is_not_empty", label: "nie jest pusty" },
  ],
  select: [
    { value: "is", label: "jest" },
    { value: "is_not", label: "nie jest" },
    { value: "is_empty", label: "jest pusty" },
    { value: "is_not_empty", label: "nie jest pusty" },
  ],
};

// --- Relative date presets ---
interface RelativeDatePreset {
  value: string;
  label: string;
  group: string;
}

const RELATIVE_DATE_PRESETS: RelativeDatePreset[] = [
  // Relative intervals
  { value: "last_quarter", label: "w zeszłym kwartale", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "next_quarter", label: "w następnym kwartale", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "this_quarter", label: "w tym kwartale", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "last_month", label: "w zeszłym miesiącu", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "next_month", label: "w przyszłym miesiącu", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "this_month", label: "w tym miesiącu", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "last_week", label: "w ostatnim tygodniu", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "next_week", label: "w przyszłym tygodniu", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "this_week", label: "w tym tygodniu", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "last_year", label: "w zeszłym roku", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "next_year", label: "w przyszłym roku", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  { value: "this_year", label: "w tym roku", group: "ODSTĘPY MIĘDZY WZGLĘDNYMI DATAMI" },
  // Relative dates
  { value: "6_months_ago", label: "6 miesięcy temu", group: "WZGLĘDNE DATY" },
  { value: "5_months_ago", label: "5 miesięcy temu", group: "WZGLĘDNE DATY" },
  { value: "4_months_ago", label: "4 miesiące temu", group: "WZGLĘDNE DATY" },
  { value: "3_months_ago", label: "3 miesiące temu", group: "WZGLĘDNE DATY" },
  { value: "2_months_ago", label: "2 miesiące temu", group: "WZGLĘDNE DATY" },
  { value: "1_month_ago", label: "1 miesiąc temu", group: "WZGLĘDNE DATY" },
  { value: "2_weeks_ago", label: "2 tygodnie temu", group: "WZGLĘDNE DATY" },
  { value: "1_week_ago", label: "1 tydzień temu", group: "WZGLĘDNE DATY" },
  { value: "3_days_ago", label: "3 dni temu", group: "WZGLĘDNE DATY" },
  { value: "yesterday", label: "wczoraj", group: "WZGLĘDNE DATY" },
  { value: "today", label: "dzisiaj", group: "WZGLĘDNE DATY" },
  { value: "tomorrow", label: "jutro", group: "WZGLĘDNE DATY" },
  { value: "in_3_days", label: "za 3 dni", group: "WZGLĘDNE DATY" },
  { value: "in_1_week", label: "za 1 tydzień", group: "WZGLĘDNE DATY" },
  { value: "in_2_weeks", label: "za 2 tygodnie", group: "WZGLĘDNE DATY" },
  { value: "in_1_month", label: "za 1 miesiąc", group: "WZGLĘDNE DATY" },
];

/** Resolve a relative date preset to a date range [from, to] */
function resolveRelativeDate(preset: string): { from: string; to: string } {
  const now = new Date();
  const fmt = (d: Date) => format(d, "yyyy-MM-dd");

  switch (preset) {
    case "last_quarter": { const s = startOfQuarter(subQuarters(now, 1)); return { from: fmt(s), to: fmt(endOfQuarter(s)) }; }
    case "next_quarter": { const s = startOfQuarter(addQuarters(now, 1)); return { from: fmt(s), to: fmt(endOfQuarter(s)) }; }
    case "this_quarter": return { from: fmt(startOfQuarter(now)), to: fmt(endOfQuarter(now)) };
    case "last_month": { const s = startOfMonth(subMonths(now, 1)); return { from: fmt(s), to: fmt(endOfMonth(s)) }; }
    case "next_month": { const s = startOfMonth(addMonths(now, 1)); return { from: fmt(s), to: fmt(endOfMonth(s)) }; }
    case "this_month": return { from: fmt(startOfMonth(now)), to: fmt(endOfMonth(now)) };
    case "last_week": { const s = startOfWeek(subWeeks(now, 1), { locale: pl }); return { from: fmt(s), to: fmt(endOfWeek(s, { locale: pl })) }; }
    case "next_week": { const s = startOfWeek(addWeeks(now, 1), { locale: pl }); return { from: fmt(s), to: fmt(endOfWeek(s, { locale: pl })) }; }
    case "this_week": return { from: fmt(startOfWeek(now, { locale: pl })), to: fmt(endOfWeek(now, { locale: pl })) };
    case "last_year": { const s = startOfYear(subYears(now, 1)); return { from: fmt(s), to: fmt(endOfYear(s)) }; }
    case "next_year": { const s = startOfYear(addYears(now, 1)); return { from: fmt(s), to: fmt(endOfYear(s)) }; }
    case "this_year": return { from: fmt(startOfYear(now)), to: fmt(endOfYear(now)) };
    case "6_months_ago": { const d = subMonths(now, 6); return { from: fmt(d), to: fmt(d) }; }
    case "5_months_ago": { const d = subMonths(now, 5); return { from: fmt(d), to: fmt(d) }; }
    case "4_months_ago": { const d = subMonths(now, 4); return { from: fmt(d), to: fmt(d) }; }
    case "3_months_ago": { const d = subMonths(now, 3); return { from: fmt(d), to: fmt(d) }; }
    case "2_months_ago": { const d = subMonths(now, 2); return { from: fmt(d), to: fmt(d) }; }
    case "1_month_ago": { const d = subMonths(now, 1); return { from: fmt(d), to: fmt(d) }; }
    case "2_weeks_ago": { const d = subWeeks(now, 2); return { from: fmt(d), to: fmt(d) }; }
    case "1_week_ago": { const d = subWeeks(now, 1); return { from: fmt(d), to: fmt(d) }; }
    case "3_days_ago": { const d = subDays(now, 3); return { from: fmt(d), to: fmt(d) }; }
    case "yesterday": { const d = subDays(now, 1); return { from: fmt(d), to: fmt(d) }; }
    case "today": return { from: fmt(now), to: fmt(now) };
    case "tomorrow": { const d = subDays(now, -1); return { from: fmt(d), to: fmt(d) }; }
    case "in_3_days": { const d = subDays(now, -3); return { from: fmt(d), to: fmt(d) }; }
    case "in_1_week": { const d = addWeeks(now, 1); return { from: fmt(d), to: fmt(d) }; }
    case "in_2_weeks": { const d = addWeeks(now, 2); return { from: fmt(d), to: fmt(d) }; }
    case "in_1_month": { const d = addMonths(now, 1); return { from: fmt(d), to: fmt(d) }; }
    default: return { from: fmt(now), to: fmt(now) };
  }
}

function getRelativePresetLabel(value: string): string | null {
  return RELATIVE_DATE_PRESETS.find(p => p.value === value)?.label ?? null;
}

function isRelativePreset(value: string): boolean {
  return RELATIVE_DATE_PRESETS.some(p => p.value === value);
}

let _filterId = 0;
const genId = () => `qf_${++_filterId}`;

const formatDatePL = (dateStr: string) => {
  if (!dateStr) return "";
  // Check if it's a relative preset
  const presetLabel = getRelativePresetLabel(dateStr);
  if (presetLabel) return presetLabel;
  try {
    return format(new Date(dateStr), "dd.MM.yyyy", { locale: pl });
  } catch {
    return dateStr;
  }
};

const isEmptyOp = (op: string) => op === "is_empty" || op === "is_not_empty";

interface QuickFiltersProps {
  fields: FilterFieldDef[];
  conditions: FilterCondition[];
  onChange: (conditions: FilterCondition[]) => void;
  maxConditions?: number;
}

export default function QuickFilters({ fields, conditions, onChange, maxConditions = 10 }: QuickFiltersProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const filteredFields = fields.filter(f =>
    f.label.toLowerCase().includes(search.toLowerCase())
  );

  const addCondition = (fieldKey: string) => {
    const field = fields.find(f => f.key === fieldKey);
    if (!field) return;
    const defaultOp = field.type === "text" ? "contains" : field.type === "number" ? "eq" : field.type === "date" ? "is" : "is";
    const newCondition: FilterCondition = {
      id: genId(),
      fieldKey,
      operator: defaultOp,
      value: "",
      valueTo: "",
      useExactDate: false,
    };
    onChange([...conditions, newCondition]);
    setAddOpen(false);
    setSearch("");
    setTimeout(() => setEditingId(newCondition.id), 100);
  };

  const updateCondition = (id: string, updates: Partial<FilterCondition>) => {
    onChange(conditions.map(c => c.id === id ? { ...c, ...updates } : c));
  };

  const removeCondition = (id: string) => {
    onChange(conditions.filter(c => c.id !== id));
    if (editingId === id) setEditingId(null);
  };

  return (
    <div className="flex items-center gap-1.5 flex-wrap min-h-[32px]">
      {/* Active filter chips */}
      {conditions.map(cond => {
        const field = fields.find(f => f.key === cond.fieldKey);
        if (!field) return null;
        const ops = OPERATORS_BY_TYPE[field.type];
        const opLabel = ops.find(o => o.value === cond.operator)?.label ?? cond.operator;

        // Display value
        let displayValue = "";
        if (!isEmptyOp(cond.operator)) {
          displayValue = cond.value;
          if (field.type === "select" && field.options) {
            displayValue = field.options.find(o => o.value === cond.value)?.label ?? cond.value;
          }
          if (field.type === "date" && cond.value) {
            displayValue = formatDatePL(cond.value);
            if (cond.operator === "between" && cond.valueTo) {
              displayValue += ` — ${formatDatePL(cond.valueTo)}`;
            }
          }
        }

        return (
          <Popover
            key={cond.id}
            open={editingId === cond.id}
            onOpenChange={(open) => setEditingId(open ? cond.id : null)}
          >
            <PopoverTrigger asChild>
              <Badge
                variant="secondary"
                className="cursor-pointer hover:bg-secondary/80 transition-colors gap-1 py-1 px-2 text-[11px] font-normal"
              >
                <span className="font-medium">{field.label}</span>
                <span className="text-muted-foreground">{opLabel}</span>
                {displayValue && !isEmptyOp(cond.operator) && (
                  <span className="font-semibold text-foreground max-w-[180px] truncate">
                    {displayValue}
                  </span>
                )}
                {!displayValue && !isEmptyOp(cond.operator) && (
                  <span className="text-muted-foreground italic">...</span>
                )}
                <button
                  className="ml-0.5 hover:text-destructive transition-colors"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeCondition(cond.id);
                  }}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            </PopoverTrigger>
            <PopoverContent className="w-auto min-w-[280px] p-3 space-y-2" align="start">
              <div className="text-xs font-semibold text-muted-foreground">{field.label}</div>
              {/* Operator select */}
              <Select
                value={cond.operator}
                onValueChange={(v) => {
                  const updates: Partial<FilterCondition> = { operator: v as Operator };
                  if (v !== "between") updates.valueTo = "";
                  if (isEmptyOp(v)) { updates.value = ""; updates.valueTo = ""; }
                  updateCondition(cond.id, updates);
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ops.map(op => (
                    <SelectItem key={op.value} value={op.value} className="text-xs">
                      {op.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Value input - type-specific (hidden for empty/not_empty ops) */}
              {!isEmptyOp(cond.operator) && (
                <FilterValueInput
                  field={field}
                  cond={cond}
                  onUpdate={(updates) => updateCondition(cond.id, updates)}
                />
              )}
            </PopoverContent>
          </Popover>
        );
      })}

      {/* Add condition button */}
      {conditions.length < maxConditions && (
        <Popover open={addOpen} onOpenChange={setAddOpen}>
          <PopoverTrigger asChild>
            {conditions.length === 0 ? (
              <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Dodaj warunek
              </Button>
            ) : (
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                <Filter className="h-3.5 w-3.5" />
              </Button>
            )}
          </PopoverTrigger>
          <PopoverContent className="w-56 p-2" align="start">
            <div className="relative mb-2">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Szukaj pola..."
                className="h-7 text-xs pl-7"
                autoFocus
              />
            </div>
            <div className="max-h-[200px] overflow-y-auto space-y-0.5">
              {filteredFields.map(field => (
                <button
                  key={field.key}
                  className="w-full text-left px-2 py-1.5 text-xs rounded-md hover:bg-muted/80 transition-colors"
                  onClick={() => addCondition(field.key)}
                >
                  {field.label}
                </button>
              ))}
              {filteredFields.length === 0 && (
                <div className="text-xs text-muted-foreground text-center py-3">
                  Brak pasujących pól
                </div>
              )}
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

// --- Separate value input component per field type ---
function FilterValueInput({
  field,
  cond,
  onUpdate,
}: {
  field: FilterFieldDef;
  cond: FilterCondition;
  onUpdate: (updates: Partial<FilterCondition>) => void;
}) {
  if (field.type === "select" && field.options) {
    return (
      <Select
        value={cond.value}
        onValueChange={(v) => onUpdate({ value: v })}
      >
        <SelectTrigger className="h-8 text-xs">
          <SelectValue placeholder="Wybierz..." />
        </SelectTrigger>
        <SelectContent>
          {field.options.map(opt => (
            <SelectItem key={opt.value} value={opt.value} className="text-xs">
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (field.type === "date") {
    return <DateFilterInput cond={cond} onUpdate={onUpdate} />;
  }

  if (field.type === "number") {
    return (
      <Input
        type="number"
        value={cond.value}
        onChange={(e) => onUpdate({ value: e.target.value })}
        placeholder="0"
        className="h-8 text-xs"
        autoFocus
      />
    );
  }

  // text
  return (
    <Input
      type="text"
      value={cond.value}
      onChange={(e) => onUpdate({ value: e.target.value })}
      placeholder="Wpisz wartość..."
      className="h-8 text-xs"
      autoFocus
    />
  );
}

// --- Enhanced date filter input with exact/relative toggle ---
function DateFilterInput({
  cond,
  onUpdate,
}: {
  cond: FilterCondition;
  onUpdate: (updates: Partial<FilterCondition>) => void;
}) {
  const useExact = cond.useExactDate ?? false;
  const isBetween = cond.operator === "between";
  const [presetSearch, setPresetSearch] = useState("");

  const filteredPresets = RELATIVE_DATE_PRESETS.filter(p =>
    p.label.toLowerCase().includes(presetSearch.toLowerCase())
  );

  // Group presets
  const groups = filteredPresets.reduce<Record<string, RelativeDatePreset[]>>((acc, p) => {
    if (!acc[p.group]) acc[p.group] = [];
    acc[p.group].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-2">
      {/* Toggle exact/relative */}
      <div className="flex items-center gap-2">
        <Switch
          checked={useExact}
          onCheckedChange={(checked) => {
            onUpdate({ useExactDate: checked, value: "", valueTo: "" });
          }}
          className="scale-75"
        />
        <span className="text-[11px] text-muted-foreground">Użyj dokładnej daty</span>
      </div>

      {useExact ? (
        // Exact date mode with calendar
        <div className="space-y-2">
          <div>
            <div className="text-[10px] text-muted-foreground mb-1">
              {isBetween ? "Od:" : "Data:"}
            </div>
            <DatePickerInline
              date={cond.value && !isRelativePreset(cond.value) ? new Date(cond.value) : undefined}
              onSelect={(d) => onUpdate({ value: d ? format(d, "yyyy-MM-dd") : "" })}
            />
          </div>
          {isBetween && (
            <div>
              <div className="text-[10px] text-muted-foreground mb-1">Do:</div>
              <DatePickerInline
                date={cond.valueTo && !isRelativePreset(cond.valueTo) ? new Date(cond.valueTo) : undefined}
                onSelect={(d) => onUpdate({ valueTo: d ? format(d, "yyyy-MM-dd") : "" })}
              />
            </div>
          )}
        </div>
      ) : (
        // Relative date preset mode
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              value={presetSearch}
              onChange={(e) => setPresetSearch(e.target.value)}
              placeholder="Szukaj..."
              className="h-7 text-xs pl-7"
            />
          </div>
          <div className="max-h-[220px] overflow-y-auto space-y-1">
            {Object.entries(groups).map(([group, presets]) => (
              <div key={group}>
                <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider px-1 py-1 sticky top-0 bg-popover">
                  {group}
                </div>
                {presets.map(preset => (
                  <button
                    key={preset.value}
                    className={cn(
                      "w-full text-left px-2 py-1.5 text-xs rounded-md transition-colors",
                      cond.value === preset.value
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-muted/80"
                    )}
                    onClick={() => onUpdate({ value: preset.value })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            ))}
            {Object.keys(groups).length === 0 && (
              <div className="text-xs text-muted-foreground text-center py-3">
                Brak pasujących opcji
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// --- Inline date picker with calendar ---
function DatePickerInline({
  date,
  onSelect,
}: {
  date: Date | undefined;
  onSelect: (date: Date | undefined) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-full justify-start text-left font-normal h-8 text-xs",
            !date && "text-muted-foreground"
          )}
        >
          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
          {date ? format(date, "dd.MM.yyyy", { locale: pl }) : "DD.MM.YYYY"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start" side="bottom">
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => {
            onSelect(d);
            setOpen(false);
          }}
          initialFocus
          className={cn("p-3 pointer-events-auto")}
        />
      </PopoverContent>
    </Popover>
  );
}

// --- Utility: Apply filters to data ---
export function applyFilters<T extends Record<string, any>>(
  data: T[],
  conditions: FilterCondition[],
  fields: FilterFieldDef[],
  getFieldValue: (item: T, fieldKey: string) => any
): T[] {
  if (conditions.length === 0) return data;

  return data.filter(item => {
    return conditions.every(cond => {
      const field = fields.find(f => f.key === cond.fieldKey);
      if (!field) return true;

      const raw = getFieldValue(item, cond.fieldKey);

      // Handle empty/not_empty operators first
      if (cond.operator === "is_empty") {
        return raw == null || String(raw).trim() === "" || raw === 0;
      }
      if (cond.operator === "is_not_empty") {
        return raw != null && String(raw).trim() !== "" && raw !== 0;
      }

      if (!cond.value) return true;

      const val = raw != null ? String(raw) : "";
      const filterVal = cond.value;

      switch (field.type) {
        case "text": {
          const lower = val.toLowerCase();
          const fLower = filterVal.toLowerCase();
          if (cond.operator === "contains") return lower.includes(fLower);
          if (cond.operator === "is") return lower === fLower;
          if (cond.operator === "is_not") return lower !== fLower;
          if (cond.operator === "starts_with") return lower.startsWith(fLower);
          return true;
        }

        case "number": {
          const num = parseFloat(val) || 0;
          const fNum = parseFloat(filterVal) || 0;
          if (cond.operator === "eq") return num === fNum;
          if (cond.operator === "gt") return num > fNum;
          if (cond.operator === "lt") return num < fNum;
          if (cond.operator === "gte") return num >= fNum;
          if (cond.operator === "lte") return num <= fNum;
          return true;
        }

        case "date": {
          if (!val || !filterVal) return true;
          const d = val.slice(0, 10);
          
          // Check if filterVal is a relative preset
          if (isRelativePreset(filterVal)) {
            const resolved = resolveRelativeDate(filterVal);
            // For relative presets, treat operators as range-based
            if (cond.operator === "is") return d >= resolved.from && d <= resolved.to;
            if (cond.operator === "is_not") return d < resolved.from || d > resolved.to;
            if (cond.operator === "before") return d < resolved.from;
            if (cond.operator === "after") return d > resolved.to;
            if (cond.operator === "on_or_before") return d <= resolved.to;
            if (cond.operator === "on_or_after") return d >= resolved.from;
            if (cond.operator === "between") return d >= resolved.from && d <= resolved.to;
            return true;
          }

          const fd = filterVal.slice(0, 10);
          if (cond.operator === "is") return d === fd;
          if (cond.operator === "is_not") return d !== fd;
          if (cond.operator === "before") return d < fd;
          if (cond.operator === "after") return d > fd;
          if (cond.operator === "on_or_before") return d <= fd;
          if (cond.operator === "on_or_after") return d >= fd;
          if (cond.operator === "between") {
            const fdTo = (cond.valueTo ?? "").slice(0, 10);
            if (!fdTo) return d >= fd;
            return d >= fd && d <= fdTo;
          }
          return true;
        }

        case "select": {
          if (cond.operator === "is") return val === filterVal;
          if (cond.operator === "is_not") return val !== filterVal;
          return true;
        }

        default:
          return true;
      }
    });
  });
}
