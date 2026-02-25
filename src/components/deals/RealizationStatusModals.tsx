import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pause, Receipt, Play } from "lucide-react";

const ON_HOLD_REASONS = [
  "Klient prosi o termin później",
  "Brak towaru",
  "Warunki na budowie",
  "Finansowanie / formalności",
  "Inne",
];

interface OnHoldModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (data: { reason: string; until: string | null; note: string }) => void;
}

export function OnHoldModal({ open, onOpenChange, onConfirm }: OnHoldModalProps) {
  const [reason, setReason] = useState(ON_HOLD_REASONS[0]);
  const [until, setUntil] = useState("");
  const [note, setNote] = useState("");

  const handleConfirm = () => {
    onConfirm({ reason, until: until || null, note });
    setReason(ON_HOLD_REASONS[0]);
    setUntil("");
    setNote("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pause className="h-4 w-4 text-amber-500" />
            Montaż na później
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Powód</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ON_HOLD_REASONS.map(r => (
                  <SelectItem key={r} value={r}>{r}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Przypomnij dnia (opcjonalnie)</Label>
            <Input type="date" value={until} onChange={e => setUntil(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Notatka (opcjonalnie)</Label>
            <Textarea value={note} onChange={e => setNote(e.target.value)} rows={2} placeholder="Krótka notatka..." />
          </div>
          <Button onClick={handleConfirm} className="w-full gap-1.5">
            <Pause className="h-4 w-4" /> Odłóż montaż
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ReadyToInvoiceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (note: string) => void;
}

export function ReadyToInvoiceModal({ open, onOpenChange, onConfirm }: ReadyToInvoiceModalProps) {
  const [note, setNote] = useState("");

  const handleConfirm = () => {
    onConfirm(note);
    setNote("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-blue-500" />
            Do rozliczenia
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label className="text-xs">Notatka (opcjonalnie)</Label>
            <Textarea value={note} onChange={e => setNote(e.target.value)} rows={2} placeholder="Krótka notatka..." />
          </div>
          <Button onClick={handleConfirm} className="w-full gap-1.5">
            <Receipt className="h-4 w-4" /> Oznacz do rozliczenia
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
