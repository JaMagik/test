/**
 * EmailOutcomeModal – simplified "confirm send" modal for email activities.
 * The email type/purpose was already set during planning.
 * Now we just confirm the send result + optional follow-up.
 */
import { useState, useMemo } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle, CheckCircle, XCircle, Clock } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Mail, Ban } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  toLocalDateStr, addLocalDays, isDateTimeInPast,
  buildEmailQuickOpts, TIME_OPTIONS,
  type DateQuickOption,
} from "@/utils/datePresets";

type EmailSendResult = "sent" | "failed" | "not_sent";

const SEND_RESULTS: { value: EmailSendResult; label: string; desc: string; icon: typeof CheckCircle; color: string }[] = [
  { value: "sent", label: "Wysłano", desc: "E-mail dostarczony", icon: CheckCircle, color: "text-emerald-600 border-emerald-300 bg-emerald-50 dark:bg-emerald-900/20 dark:border-emerald-700" },
  { value: "failed", label: "Błąd / niedostarczony", desc: "Błąd adresu lub zwrot", icon: XCircle, color: "text-destructive border-destructive/30 bg-destructive/5" },
  { value: "not_sent", label: "Nie wysłano (przełóż)", desc: "Do wysłania później", icon: Clock, color: "text-orange-600 border-orange-300 bg-orange-50 dark:bg-orange-900/20 dark:border-orange-700" },
];

const FOLLOW_UP_TYPES = [
  { value: "call", label: "📞 Telefon" },
  { value: "email", label: "✉️ E-mail" },
];

// All date helpers now imported from @/utils/datePresets

export interface EmailOutcomeResult {
  sendResult: EmailSendResult;
  note?: string;
  // Follow-up (for "sent" result)
  createFollowUp: boolean;
  followUpType?: string;
  followUpDate?: string;
  followUpTime?: string;
  // Reschedule (for "not_sent" result)
  rescheduleDate?: string;
  rescheduleTime?: string;
  // Legacy compat fields (kept for backward compat in hook)
  emailType: string;
  emailPurpose: string;
  subject: string;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: (result: EmailOutcomeResult) => void;
}

export default function EmailOutcomeModal({ open, onOpenChange, onConfirm }: Props) {
  const [sendResult, setSendResult] = useState<EmailSendResult | "">("");
  const [note, setNote] = useState("");
  const [wantFollowUp, setWantFollowUp] = useState(false);
  const [followUpType, setFollowUpType] = useState("call");
  const [followUpDate, setFollowUpDate] = useState(() => toLocalDateStr(addLocalDays(new Date(), 1)));
  const [followUpTime, setFollowUpTime] = useState("10:00");
  const [rescheduleDate, setRescheduleDate] = useState(() => toLocalDateStr(addLocalDays(new Date(), 1)));
  const [rescheduleTime, setRescheduleTime] = useState("10:00");

  const quickOpts = useMemo(() => buildEmailQuickOpts(), []);

  const followUpInPast = wantFollowUp && sendResult === "sent" && isDateTimeInPast(followUpDate, followUpTime);

  const rescheduleInPast = sendResult === "not_sent" && isDateTimeInPast(rescheduleDate, rescheduleTime);

  const canConfirm = !!sendResult && !followUpInPast && !rescheduleInPast;

  const handleClose = () => {
    onOpenChange(false);
    setSendResult(""); setNote("");
    setWantFollowUp(false); setFollowUpType("call");
    setFollowUpDate(toLocalDateStr(addLocalDays(new Date(), 1))); setFollowUpTime("10:00");
    setRescheduleDate(toLocalDateStr(addLocalDays(new Date(), 1))); setRescheduleTime("10:00");
  };

  const handleConfirm = () => {
    if (!sendResult) return;
    onConfirm({
      sendResult: sendResult as EmailSendResult,
      note: note.trim() || undefined,
      createFollowUp: wantFollowUp && sendResult === "sent",
      followUpType: wantFollowUp && sendResult === "sent" ? followUpType : undefined,
      followUpDate: wantFollowUp && sendResult === "sent" ? followUpDate : undefined,
      followUpTime: wantFollowUp && sendResult === "sent" ? followUpTime : undefined,
      rescheduleDate: sendResult === "not_sent" ? rescheduleDate : undefined,
      rescheduleTime: sendResult === "not_sent" ? rescheduleTime : undefined,
      // Legacy compat
      emailType: "",
      emailPurpose: "",
      subject: "",
    });
    handleClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-sm max-h-[92vh] overflow-y-auto" onPointerDownOutside={e => e.preventDefault()} onInteractOutside={e => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Mail className="h-4 w-4 text-primary" />
            Potwierdź wysyłkę
          </DialogTitle>
          <DialogDescription className="sr-only">Potwierdź wynik wysyłki e-maila</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {/* Send result selection */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Wynik wysyłki</Label>
            <div className="space-y-1.5">
              {SEND_RESULTS.map(r => {
                const Icon = r.icon;
                const selected = sendResult === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setSendResult(r.value)}
                    className={cn(
                      "w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all text-sm",
                      selected ? r.color + " ring-1 ring-current/20" : "border-border bg-background hover:bg-muted/50"
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", selected ? "" : "text-muted-foreground")} />
                    <div>
                      <div className="font-medium">{r.label}</div>
                      <div className={cn("text-xs", selected ? "opacity-80" : "text-muted-foreground")}>{r.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Note */}
          <div className="space-y-1">
            <Label className="text-xs">Notatka (opcjonalnie)</Label>
            <Textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Dodatkowe informacje..."
              className="min-h-[48px] text-sm resize-none"
            />
          </div>

          {/* Follow-up (only for "sent") */}
          {sendResult === "sent" && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="email-followup"
                  checked={wantFollowUp}
                  onCheckedChange={(c) => setWantFollowUp(!!c)}
                />
                <label htmlFor="email-followup" className="text-sm font-medium cursor-pointer">
                  Zaplanuj follow-up?
                </label>
              </div>

              {wantFollowUp && (
                <div className="space-y-2 pl-1">
                  <div className="flex gap-1.5">
                    {FOLLOW_UP_TYPES.map(t => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setFollowUpType(t.value)}
                        className={cn(
                          "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                          followUpType === t.value
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border hover:bg-muted"
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {quickOpts.map(opt => (
                      <div key={opt.label} className="relative group">
                        <button
                          type="button"
                          onClick={() => { if (!opt.disabled) { setFollowUpDate(opt.date); setFollowUpTime(opt.time); } }}
                          disabled={opt.disabled}
                          className={cn(
                            "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                            opt.date === followUpDate && opt.time === followUpTime
                              ? "bg-primary text-primary-foreground border-primary"
                              : opt.disabled
                              ? "bg-muted text-muted-foreground border-border opacity-50 cursor-not-allowed"
                              : opt.warning
                              ? "bg-accent text-accent-foreground border-border ring-1 ring-destructive/30"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          <span className="flex items-center gap-1">
                            {opt.disabled && <Ban className="h-3 w-3" />}
                            {opt.label}
                          </span>
                        </button>
                        {opt.tooltip && (
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 z-50 hidden group-hover:block">
                            <div className="bg-foreground text-background text-xs rounded px-2 py-1 whitespace-nowrap shadow-lg">{opt.tooltip}</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 items-end">
                    <div className="flex-1 space-y-1">
                      <Label className="text-xs text-muted-foreground">Data</Label>
                      <Input type="date" value={followUpDate} onChange={e => setFollowUpDate(e.target.value)} className="h-9 text-sm" />
                    </div>
                    <div className="w-28 space-y-1">
                      <Label className="text-xs text-muted-foreground">Godzina</Label>
                      <Select value={followUpTime} onValueChange={setFollowUpTime}>
                        <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="max-h-48">
                          {TIME_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {followUpInPast && (
                    <Alert variant="destructive" className="py-2 px-3">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="text-xs">
                        Termin musi być w przyszłości.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Reschedule (for "not_sent") */}
          {sendResult === "not_sent" && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <Label className="text-xs font-medium">Nowy termin wysyłki</Label>
              <div className="flex flex-wrap gap-1.5">
                {quickOpts.map(opt => (
                  <div key={opt.label} className="relative group">
                    <button
                      type="button"
                      onClick={() => { if (!opt.disabled) { setRescheduleDate(opt.date); setRescheduleTime(opt.time); } }}
                      disabled={opt.disabled}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                        opt.date === rescheduleDate && opt.time === rescheduleTime
                          ? "bg-primary text-primary-foreground border-primary"
                          : opt.disabled
                          ? "bg-muted text-muted-foreground border-border opacity-50 cursor-not-allowed"
                          : opt.warning
                          ? "bg-accent text-accent-foreground border-border ring-1 ring-destructive/30"
                          : "bg-background text-foreground border-border hover:bg-muted"
                      )}
                    >
                      <span className="flex items-center gap-1">
                        {opt.disabled && <Ban className="h-3 w-3" />}
                        {opt.label}
                      </span>
                    </button>
                    {opt.tooltip && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 z-50 hidden group-hover:block">
                        <div className="bg-foreground text-background text-xs rounded px-2 py-1 whitespace-nowrap shadow-lg">{opt.tooltip}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-2 items-end">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-muted-foreground">Data</Label>
                  <Input type="date" value={rescheduleDate} onChange={e => setRescheduleDate(e.target.value)} className="h-9 text-sm" />
                </div>
                <div className="w-28 space-y-1">
                  <Label className="text-xs text-muted-foreground">Godzina</Label>
                  <Select value={rescheduleTime} onValueChange={setRescheduleTime}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-48">
                      {TIME_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {rescheduleInPast && (
                <Alert variant="destructive" className="py-2 px-3">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Termin musi być w przyszłości.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={handleClose}>Anuluj</Button>
            <Button className="flex-1" disabled={!canConfirm} onClick={handleConfirm}>
              {sendResult === "sent" ? "Zapisz" : sendResult === "not_sent" ? "Przełóż" : "Zapisz"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
