/**
 * SetInstallWindowModal – "Ustal okno montażu" modal.
 * Two modes: "within N days" (auto-computed range) or "specific date range".
 */
import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Calendar, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { ensureInstallConfirmCall } from "@/utils/stageAutoTasks";
import { useAuth } from "@/contexts/AuthContext";

const WITHIN_OPTIONS = [
  { value: 30, label: "W ciągu 30 dni" },
  { value: 60, label: "W ciągu 60 dni" },
  { value: 90, label: "W ciągu 90 dni" },
];

function addDays(date: Date, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  dealId: string;
  clientId?: string | null;
  currentFrom: string | null;
  currentTo: string | null;
  currentNote: string | null;
  currentConfirmed: boolean;
  onSaved: () => void;
}

export default function SetInstallWindowModal({
  open, onOpenChange, dealId, clientId,
  currentFrom, currentTo, currentNote, currentConfirmed,
  onSaved,
}: Props) {
  const { user } = useAuth();
  const [mode, setMode] = useState<"within" | "range">(currentFrom ? "range" : "within");
  const [withinDays, setWithinDays] = useState(30);
  const [dateFrom, setDateFrom] = useState(currentFrom ?? "");
  const [dateTo, setDateTo] = useState(currentTo ?? "");
  const [note, setNote] = useState(currentNote ?? "");
  const [confirmed, setConfirmed] = useState(currentConfirmed);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(currentFrom ? "range" : "within");
      setWithinDays(30);
      setDateFrom(currentFrom ?? "");
      setDateTo(currentTo ?? "");
      setNote(currentNote ?? "");
      setConfirmed(currentConfirmed);
    }
  }, [open, currentFrom, currentTo, currentNote, currentConfirmed]);

  // Auto-compute suggested dates for "within" mode
  useEffect(() => {
    if (mode === "within") {
      const today = new Date();
      const from = addDays(today, withinDays - 10);
      const to = addDays(today, withinDays - 10 + 7);
      setDateFrom(from);
      setDateTo(to);
    }
  }, [mode, withinDays]);

  const handleSave = async () => {
    if (!dateFrom || !dateTo) {
      toast({ title: "Podaj obie daty", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("deals").update({
      planned_install_from: dateFrom,
      planned_install_to: dateTo,
      planned_install_note: note.trim() || null,
      install_window_confirmed: confirmed,
      planned_install_window: "DATE_RANGE",
    } as any).eq("id", dealId);
    setSaving(false);

    if (error) {
      toast({ title: "Błąd zapisu", description: error.message, variant: "destructive" });
    } else {
      // Ensure install confirm call is created/updated/closed
      await ensureInstallConfirmCall({
        dealId,
        installFrom: dateFrom,
        confirmed,
        userId: user?.id,
        clientId: clientId ?? undefined,
      });
      toast({ title: confirmed ? "Termin montażu potwierdzony" : "Okno montażu ustawione" });
      onOpenChange(false);
      onSaved();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Calendar className="h-4 w-4 text-primary" />
            Ustal okno montażu
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Mode selection */}
          <RadioGroup value={mode} onValueChange={(v) => setMode(v as "within" | "range")} className="space-y-2">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="within" id="within" />
              <Label htmlFor="within" className="text-sm cursor-pointer">W ciągu (auto zakres)</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="range" id="range" />
              <Label htmlFor="range" className="text-sm cursor-pointer">Konkretny zakres dat</Label>
            </div>
          </RadioGroup>

          {/* Within mode - pick days */}
          {mode === "within" && (
            <div className="flex gap-2">
              {WITHIN_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setWithinDays(opt.value)}
                  className={`flex-1 text-xs py-2 rounded-lg border transition-colors ${
                    withinDays === opt.value
                      ? "border-primary bg-primary/5 text-primary font-medium"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Date range inputs - always editable */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Od</Label>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Do</Label>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 text-sm" />
            </div>
          </div>

          {mode === "within" && dateFrom && dateTo && (
            <p className="text-xs text-muted-foreground">
              Sugerowane okno: {new Date(dateFrom).toLocaleDateString("pl-PL")} – {new Date(dateTo).toLocaleDateString("pl-PL")}
              <span className="block text-[10px]">Możesz edytować daty powyżej.</span>
            </p>
          )}

          {/* Note */}
          <div className="space-y-1">
            <Label className="text-xs">Notatka <span className="text-muted-foreground">(opcjonalnie)</span></Label>
            <Textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              className="min-h-[50px] text-xs resize-none"
              placeholder="np. Klient preferuje weekendy…"
            />
          </div>

          {/* Confirmed checkbox */}
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(!!v)} />
            <span className="text-sm">Potwierdzone z klientem</span>
          </label>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button size="sm" disabled={saving || !dateFrom || !dateTo} onClick={handleSave}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
            Zapisz
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
