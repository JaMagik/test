/**
 * EditInstallPlanModal – edit realization plan (install window, priority, note).
 */
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, Wrench } from "lucide-react";
import { INSTALL_WINDOW_LABELS } from "./ContractSignedModal";
import { PRIORITY_OPTIONS, type PriorityValue } from "@/utils/priorityConfig";
import { toast } from "@/hooks/use-toast";

const INSTALL_WINDOW_OPTIONS = [
  { value: "ASAP_30", label: "Jak najszybciej (do 30 dni)" },
  { value: "IN_60_DAYS", label: "W ciągu 60 dni" },
  { value: "IN_90_DAYS", label: "W ciągu 90 dni" },
  { value: "SPRING", label: "Wiosna" },
  { value: "SUMMER", label: "Lato" },
  { value: "AUTUMN", label: "Jesień" },
  { value: "WINTER", label: "Zima" },
  { value: "DATE_RANGE", label: "Zakres dat…" },
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  dealId: string;
  currentWindow: string | null;
  currentFrom: string | null;
  currentTo: string | null;
  currentPriority: string | null;
  currentNote: string | null;
  onSaved: () => void;
}

export default function EditInstallPlanModal({ open, onOpenChange, dealId, currentWindow, currentFrom, currentTo, currentPriority, currentNote, onSaved }: Props) {
  const [installWindow, setInstallWindow] = useState(currentWindow ?? "");
  const [installFrom, setInstallFrom] = useState(currentFrom ?? "");
  const [installTo, setInstallTo] = useState(currentTo ?? "");
  const [priority, setPriority] = useState<PriorityValue>((currentPriority as PriorityValue) ?? "medium");
  const [note, setNote] = useState(currentNote ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setInstallWindow(currentWindow ?? "");
      setInstallFrom(currentFrom ?? "");
      setInstallTo(currentTo ?? "");
      setPriority((currentPriority as PriorityValue) ?? "medium");
      setNote(currentNote ?? "");
    }
  }, [open, currentWindow, currentFrom, currentTo, currentPriority, currentNote]);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase.from("deals").update({
      planned_install_window: installWindow || null,
      planned_install_from: installWindow === "DATE_RANGE" && installFrom ? installFrom : null,
      planned_install_to: installWindow === "DATE_RANGE" && installTo ? installTo : null,
      realization_priority: priority,
      planned_install_note: note.trim() || null,
    } as any).eq("id", dealId);

    setSaving(false);
    if (error) {
      toast({ title: "Błąd zapisu", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Plan realizacji zaktualizowany" });
      onOpenChange(false);
      onSaved();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Wrench className="h-4 w-4 text-primary" />
            Edytuj plan realizacji
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Wstępny termin montażu</Label>
            <Select value={installWindow} onValueChange={setInstallWindow}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue placeholder="Wybierz termin…" />
              </SelectTrigger>
              <SelectContent>
                {INSTALL_WINDOW_OPTIONS.map(o => (
                  <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {installWindow === "DATE_RANGE" && (
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Od</Label>
                <Input type="date" value={installFrom} onChange={e => setInstallFrom(e.target.value)} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Do</Label>
                <Input type="date" value={installTo} onChange={e => setInstallTo(e.target.value)} className="h-8 text-xs" />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs">Priorytet realizacji</Label>
            <Select value={priority} onValueChange={v => setPriority(v as PriorityValue)}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_OPTIONS.map(p => (
                  <SelectItem key={p.value} value={p.value} className="text-xs">
                    <span className="flex items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${p.dotClass}`} />
                      {p.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Notatka do terminu <span className="text-muted-foreground">(opcjonalnie)</span></Label>
            <Textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              className="min-h-[50px] text-xs resize-none"
              placeholder="np. Klient preferuje weekendy…"
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button size="sm" disabled={saving} onClick={handleSave}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
            Zapisz
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
