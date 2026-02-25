/**
 * InstallConfirmTaskModal – modal shown when clicking the "Potwierdź termin montażu" task.
 * Options: Confirmed / Not reached / Not confirmed → follow-up scheduling with +1/+3/+7/date range.
 */
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar, CheckCircle2, PhoneOff, XCircle, CalendarPlus } from "lucide-react";

export type InstallConfirmResult =
  | { outcome: "confirmed"; from: string; to: string }
  | { outcome: "not_reached" | "not_confirmed"; followUpDate: string; note: string };

interface Props {
  open: boolean;
  onClose: () => void;
  initialFrom: string | null;
  initialTo: string | null;
  onConfirm: (result: InstallConfirmResult) => Promise<void>;
}

const FOLLOW_UP_OPTIONS = [
  { label: "+1 dzień", days: 1 },
  { label: "+3 dni", days: 3 },
  { label: "+7 dni", days: 7 },
];

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

export default function InstallConfirmTaskModal({ open, onClose, initialFrom, initialTo, onConfirm }: Props) {
  const [step, setStep] = useState<"choose" | "confirm" | "followup">("choose");
  const [from, setFrom] = useState(initialFrom ?? "");
  const [to, setTo] = useState(initialTo ?? "");
  const [followUpDate, setFollowUpDate] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [outcomeType, setOutcomeType] = useState<"not_reached" | "not_confirmed">("not_reached");
  const [saving, setSaving] = useState(false);

  const resetState = () => {
    setStep("choose");
    setFrom(initialFrom ?? "");
    setTo(initialTo ?? "");
    setFollowUpDate("");
    setFollowUpNote("");
    setOutcomeType("not_reached");
  };

  const handleOpenChange = (o: boolean) => {
    if (o) resetState();
    if (!o) onClose();
  };

  const handleConfirm = async () => {
    if (!from || !to) return;
    setSaving(true);
    await onConfirm({ outcome: "confirmed", from, to });
    setSaving(false);
  };

  const handleFollowUp = async () => {
    if (!followUpDate) return;
    setSaving(true);
    await onConfirm({ outcome: outcomeType, followUpDate, note: followUpNote });
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Potwierdzenie terminu montażu
          </DialogTitle>
        </DialogHeader>

        {step === "choose" && (
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Czy udało się potwierdzić termin montażu z klientem?
            </p>
            <div className="grid gap-2">
              <button
                onClick={() => { setStep("confirm"); setFrom(initialFrom ?? ""); setTo(initialTo ?? ""); }}
                className="flex items-center gap-3 p-3 rounded-lg border-2 border-green-500/30 bg-green-500/5 hover:bg-green-500/10 transition-colors text-left"
              >
                <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0" />
                <div>
                  <div className="font-medium text-sm text-green-700">Montaż potwierdzony</div>
                  <div className="text-xs text-muted-foreground">Klient potwierdził termin</div>
                </div>
              </button>
              <button
                onClick={() => { setOutcomeType("not_reached"); setStep("followup"); setFollowUpDate(addDays(1)); }}
                className="flex items-center gap-3 p-3 rounded-lg border-2 border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10 transition-colors text-left"
              >
                <PhoneOff className="h-5 w-5 text-amber-600 shrink-0" />
                <div>
                  <div className="font-medium text-sm text-amber-700">Nie dodzwoniłem się</div>
                  <div className="text-xs text-muted-foreground">Zaplanuj kolejną próbę kontaktu</div>
                </div>
              </button>
              <button
                onClick={() => { setOutcomeType("not_confirmed"); setStep("followup"); setFollowUpDate(addDays(3)); }}
                className="flex items-center gap-3 p-3 rounded-lg border-2 border-destructive/30 bg-destructive/5 hover:bg-destructive/10 transition-colors text-left"
              >
                <XCircle className="h-5 w-5 text-destructive shrink-0" />
                <div>
                  <div className="font-medium text-sm text-destructive">Nie potwierdzony</div>
                  <div className="text-xs text-muted-foreground">Klient chce zmienić termin lub nie potwierdza</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {step === "confirm" && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Potwierdź lub skoryguj daty montażu:
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Od</Label>
                <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="h-9 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Do</Label>
                <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="h-9 text-sm" />
              </div>
            </div>
            {(!from || !to) && (
              <p className="text-xs text-destructive">Podaj obie daty aby potwierdzić.</p>
            )}
            <DialogFooter className="gap-2">
              <Button variant="outline" size="sm" onClick={() => setStep("choose")}>Wstecz</Button>
              <Button size="sm" onClick={handleConfirm} disabled={!from || !to || saving}>
                <CheckCircle2 className="h-4 w-4 mr-1" />
                {saving ? "Zapisuję..." : "Potwierdzam termin"}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "followup" && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              {outcomeType === "not_reached"
                ? "Nie udało się dodzwonić. Kiedy ponowić próbę?"
                : "Klient nie potwierdził terminu. Kiedy ponowić kontakt?"}
            </p>

            <div>
              <Label className="text-xs mb-1.5 block">Przełóż na:</Label>
              <div className="flex gap-1.5 flex-wrap">
                {FOLLOW_UP_OPTIONS.map(opt => (
                  <button
                    key={opt.days}
                    onClick={() => setFollowUpDate(addDays(opt.days))}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${followUpDate === addDays(opt.days)
                      ? "bg-primary/10 border-primary/40 text-primary font-medium"
                      : "border-border hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-xs">Lub wybierz datę:</Label>
              <Input
                type="date"
                value={followUpDate}
                onChange={e => setFollowUpDate(e.target.value)}
                className="h-9 text-sm mt-1"
                min={new Date().toISOString().split("T")[0]}
              />
            </div>

            <div>
              <Label className="text-xs">Notatka <span className="text-muted-foreground">(opcjonalnie)</span></Label>
              <Textarea
                value={followUpNote}
                onChange={e => setFollowUpNote(e.target.value)}
                className="min-h-[50px] text-xs resize-none mt-1"
                placeholder={outcomeType === "not_reached"
                  ? "np. Telefon nie odpowiada, spróbować wieczorem..."
                  : "np. Klient prosi o przesunięcie o 2 tygodnie..."}
              />
            </div>

            <DialogFooter className="gap-2">
              <Button variant="outline" size="sm" onClick={() => setStep("choose")}>Wstecz</Button>
              <Button size="sm" onClick={handleFollowUp} disabled={!followUpDate || saving}>
                <CalendarPlus className="h-4 w-4 mr-1" />
                {saving ? "Zapisuję..." : "Zaplanuj follow-up"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
