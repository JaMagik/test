import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ClipboardCheck, CheckCircle2 } from "lucide-react";

interface ChecklistItem {
  key: string;
  label: string;
  required: boolean;
}

const ROZLICZ_ITEMS: ChecklistItem[] = [
  { key: "montaz_zakonczony", label: "Montaż zakończony", required: true },
  { key: "protokol_odbior", label: "Protokół / odbiór (jeśli dotyczy)", required: false },
  { key: "dokumentacja_zdjecia", label: "Dokumentacja / zdjęcia (jeśli dotyczy)", required: false },
  { key: "usterki_brak", label: "Usterki: brak lub zaplanowane", required: true },
  { key: "dane_rozliczenie", label: "Dane do rozliczenia kompletne", required: true },
];

const ZAKONCZ_ITEMS: ChecklistItem[] = [
  { key: "faktura_koncowa", label: "Faktura końcowa wystawiona", required: true },
];

interface SettlementChecklistModalProps {
  open: boolean;
  onClose: () => void;
  mode: "rozlicz" | "zakoncz";
  onConfirm: () => Promise<void>;
}

export default function SettlementChecklistModal({ open, onClose, mode, onConfirm }: SettlementChecklistModalProps) {
  const items = mode === "rozlicz" ? ROZLICZ_ITEMS : ZAKONCZ_ITEMS;
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  const toggle = (key: string) => setChecked(prev => ({ ...prev, [key]: !prev[key] }));

  const requiredDone = items.filter(i => i.required).every(i => checked[i.key]);
  const checkedCount = items.filter(i => checked[i.key]).length;

  const handleConfirm = async () => {
    setSaving(true);
    await onConfirm();
    setSaving(false);
    setChecked({});
  };

  const handleOpenChange = (o: boolean) => {
    if (!o) {
      onClose();
      setChecked({});
    }
  };

  const title = mode === "rozlicz" ? "Gotowość do rozliczenia" : "Zakończyć realizację?";
  const description = mode === "rozlicz"
    ? "Potwierdź poniższe punkty przed przeniesieniem do etapu rozliczenia."
    : "Potwierdź, że faktura końcowa została wystawiona, aby zakończyć transakcję.";
  const confirmLabel = mode === "rozlicz" ? "Rozlicz" : "Tak, zakończ";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-primary" />
            {title}
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">{description}</p>

        <div className="space-y-3 py-2">
          {items.map(item => (
            <label
              key={item.key}
              className="flex items-start gap-3 cursor-pointer group"
            >
              <Checkbox
                checked={!!checked[item.key]}
                onCheckedChange={() => toggle(item.key)}
                className="mt-0.5"
              />
              <div>
                <span className={`text-sm ${checked[item.key] ? "line-through text-muted-foreground" : ""}`}>
                  {item.label}
                </span>
                {item.required && !checked[item.key] && (
                  <span className="text-[10px] text-destructive ml-1.5">wymagane</span>
                )}
              </div>
            </label>
          ))}
        </div>

        <div className="text-xs text-muted-foreground">
          {checkedCount}/{items.length} zaznaczonych
          {!requiredDone && <span className="text-destructive ml-2">— uzupełnij wymagane pozycje</span>}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Anuluj</Button>
          <Button onClick={handleConfirm} disabled={!requiredDone || saving}>
            <CheckCircle2 className="h-4 w-4 mr-1" />
            {saving ? "Zapisuję..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
