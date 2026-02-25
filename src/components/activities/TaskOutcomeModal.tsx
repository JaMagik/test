/**
 * TaskOutcomeModal – modal for closing tasks (non-checklist).
 * Options: Wykonane, Przełożone, Anulowane, Nie dotyczy
 */
import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import {
  CheckCircle2, CalendarDays, XCircle, MinusCircle, AlertTriangle,
} from "lucide-react";
import {
  toLocalDateStr, addLocalDays, tomorrow10, isDateTimeInPast,
  buildDayOptions,
  type DateQuickOption,
} from "@/utils/datePresets";

export interface TaskOutcomeResult {
  outcome: "completed" | "rescheduled" | "canceled" | "not_applicable";
  note?: string;
  cancelReason?: string;
  newDueDate?: string;
  newDueTime?: string;
}

const OUTCOMES = [
  { key: "completed" as const, label: "Wykonane", icon: CheckCircle2, color: "text-green-600 border-green-200 hover:bg-green-50 dark:hover:bg-green-950/30" },
  { key: "rescheduled" as const, label: "Przełożone", icon: CalendarDays, color: "text-blue-600 border-blue-200 hover:bg-blue-50 dark:hover:bg-blue-950/30" },
  { key: "canceled" as const, label: "Anulowane", icon: XCircle, color: "text-destructive border-destructive/30 hover:bg-destructive/5" },
  { key: "not_applicable" as const, label: "Nie dotyczy", icon: MinusCircle, color: "text-muted-foreground border-border hover:bg-muted" },
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  activityTitle: string;
  onConfirm: (result: TaskOutcomeResult) => void;
}

export default function TaskOutcomeModal({ open, onOpenChange, activityTitle, onConfirm }: Props) {
  const [selected, setSelected] = useState<typeof OUTCOMES[number] | null>(null);
  const [note, setNote] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [newDueDate, setNewDueDate] = useState(tomorrow10().date);
  const [newDueTime, setNewDueTime] = useState("10:00");

  useEffect(() => {
    if (!open) {
      setSelected(null);
      setNote("");
      setCancelReason("");
      const tom = tomorrow10();
      setNewDueDate(tom.date);
      setNewDueTime("10:00");
    }
  }, [open]);

  const quickOpts = useMemo(() => {
    const now = new Date();
    const make = (label: string, days: number): DateQuickOption => {
      const ds = toLocalDateStr(addLocalDays(now, days));
      return { label, date: ds, time: "10:00" };
    };
    return [
      make("Jutro 10:00", 1),
      make("+2 dni 10:00", 2),
      make("+3 dni 10:00", 3),
    ];
  }, [open]);

  const isRescheduled = selected?.key === "rescheduled";
  const isCanceled = selected?.key === "canceled";
  const reschedulePast = isRescheduled && isDateTimeInPast(newDueDate, newDueTime);

  const canConfirm =
    !!selected &&
    (!isCanceled || cancelReason.trim()) &&
    (!isRescheduled || (newDueDate && !reschedulePast));

  const handleConfirm = () => {
    if (!selected) return;
    onConfirm({
      outcome: selected.key,
      note: note || undefined,
      cancelReason: isCanceled ? cancelReason : undefined,
      newDueDate: isRescheduled ? newDueDate : undefined,
      newDueTime: isRescheduled ? newDueTime : undefined,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-primary" />
            Wynik zadania
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground truncate">
          {activityTitle}
        </p>

        {/* Outcome tiles */}
        <div className="grid grid-cols-2 gap-2">
          {OUTCOMES.map(o => {
            const Icon = o.icon;
            const isActive = selected?.key === o.key;
            return (
              <button
                key={o.key}
                onClick={() => setSelected(o)}
                className={cn(
                  "flex flex-col items-center gap-2 p-4 rounded-lg border transition-all text-center",
                  isActive
                    ? "ring-2 ring-primary bg-primary/5 border-primary"
                    : o.color,
                )}
              >
                <Icon className={cn("h-6 w-6", isActive ? "text-primary" : "")} />
                <span className="text-sm font-medium">{o.label}</span>
              </button>
            );
          })}
        </div>

        {/* Reschedule date picker */}
        {isRescheduled && (
          <div className="space-y-2">
            <Label className="text-xs">Nowy termin</Label>
            <div className="flex gap-1 flex-wrap">
              {quickOpts.map(opt => (
                <Button
                  key={opt.label}
                  type="button"
                  size="sm"
                  variant={opt.date === newDueDate && opt.time === newDueTime ? "default" : "outline"}
                  className="h-7 text-xs px-2"
                  onClick={() => { setNewDueDate(opt.date); setNewDueTime(opt.time); }}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input type="date" value={newDueDate} onChange={e => setNewDueDate(e.target.value)} className="flex-1" />
              <Input type="time" value={newDueTime} onChange={e => setNewDueTime(e.target.value)} className="w-24" />
            </div>
            {reschedulePast && (
              <Alert variant="destructive" className="py-2 px-3">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs">Termin musi być w przyszłości</AlertDescription>
              </Alert>
            )}
          </div>
        )}

        {/* Cancel reason */}
        {isCanceled && (
          <div className="space-y-1">
            <Label className="text-xs">Powód anulowania *</Label>
            <Input
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
              placeholder="Podaj powód..."
            />
          </div>
        )}

        {/* Note */}
        <div className="space-y-1">
          <Label className="text-xs">Notatka (opcjonalnie)</Label>
          <Textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Dodaj notatkę..."
            className="min-h-[50px]"
          />
        </div>

        <div className="flex gap-2 justify-end pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button onClick={handleConfirm} disabled={!canConfirm}>Zatwierdź</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
