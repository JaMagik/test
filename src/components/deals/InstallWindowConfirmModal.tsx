import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar, CheckCircle2 } from "lucide-react";

interface InstallWindowConfirmModalProps {
  open: boolean;
  onClose: () => void;
  initialFrom: string | null;
  initialTo: string | null;
  onConfirm: (from: string, to: string) => Promise<void>;
}

export default function InstallWindowConfirmModal({
  open,
  onClose,
  initialFrom,
  initialTo,
  onConfirm,
}: InstallWindowConfirmModalProps) {
  const [from, setFrom] = useState(initialFrom ?? "");
  const [to, setTo] = useState(initialTo ?? "");
  const [saving, setSaving] = useState(false);

  // Reset on open
  const handleOpenChange = (o: boolean) => {
    if (o) {
      setFrom(initialFrom ?? "");
      setTo(initialTo ?? "");
    }
    if (!o) onClose();
  };

  const canConfirm = from.trim().length > 0 && to.trim().length > 0;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setSaving(true);
    await onConfirm(from, to);
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Potwierdź termin montażu
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">
            Ustaw lub potwierdź okno montażu przed przejściem do etapu „Montaż w toku".
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Od</Label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs">Do</Label>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
          </div>

          {!canConfirm && (
            <p className="text-xs text-destructive">Podaj obie daty (od i do) aby kontynuować.</p>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Anuluj</Button>
          <Button onClick={handleConfirm} disabled={!canConfirm || saving}>
            <CheckCircle2 className="h-4 w-4 mr-1" />
            {saving ? "Zapisuję..." : "Potwierdzam termin"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
