/**
 * WrongNumberDecisionModal – shown after a call outcome of "wrong_number".
 * Lets user choose: A) Mark deal as Lost  B) Mark deal as Deferred  C) Schedule next step
 */
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, XCircle, Clock, CalendarPlus } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { logDealEvent } from "@/utils/dealEventLogger";
import { logTimelineEvent } from "@/utils/timelineLogger";
import ActivityQuickForm, { type QuickActivityType } from "@/components/activities/ActivityQuickForm";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  dealId: string;
  clientId?: string | null;
  onComplete: () => void;
}

export default function WrongNumberDecisionModal({ open, onOpenChange, dealId, clientId, onComplete }: Props) {
  const { user } = useAuth();
  const [choice, setChoice] = useState<"lost" | "deferred" | "next_step" | null>(null);
  const [lostReasons, setLostReasons] = useState<{ id: string; name: string }[]>([]);
  const [deferredReasons, setDeferredReasons] = useState<{ id: string; name: string }[]>([]);
  const [selectedReason, setSelectedReason] = useState("");
  const [deferredUntil, setDeferredUntil] = useState("");
  const [quickFormOpen, setQuickFormOpen] = useState(false);
  const [quickFormType, setQuickFormType] = useState<QuickActivityType>("call");

  useEffect(() => {
    if (!open) {
      setChoice(null);
      setSelectedReason("");
      setDeferredUntil("");
      setQuickFormOpen(false);
      return;
    }
    Promise.all([
      supabase.from("lost_reasons").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("deferred_reasons").select("id, name").eq("is_active", true).order("sort_order"),
    ]).then(([lr, dr]) => {
      setLostReasons((lr.data as any[]) ?? []);
      setDeferredReasons((dr.data as any[]) ?? []);
    });
  }, [open]);

  const handleConfirm = async () => {
    if (choice === "lost") {
      const reason = selectedReason || "Błędny numer";
      await supabase.from("deals").update({
        stage: "lost",
        lost_reason: reason,
      } as any).eq("id", dealId);

      await logDealEvent({
        dealId,
        clientId: clientId ?? undefined,
        eventType: "stage_changed",
        description: `Transakcja przegrana: ${reason}`,
        userId: user?.id,
        metadata: { reason, trigger: "wrong_number", auto: true },
      });

      await logTimelineEvent({
        eventType: "deal_stage_changed",
        title: `Transakcja oznaczona jako przegrana`,
        description: `Powód: ${reason} (błędny numer telefonu)`,
        clientId,
        dealId,
        entityType: "deal",
        entityId: dealId,
        userId: user?.id,
        metadata: { reason, trigger: "wrong_number" },
      });

      toast({ title: "Transakcja oznaczona jako przegrana" });
      onOpenChange(false);
      onComplete();
    } else if (choice === "deferred") {
      const reason = selectedReason || "Błędny numer – do weryfikacji";
      await supabase.from("deals").update({
        is_deferred: true,
        deferred_reason: reason,
        deferred_until: deferredUntil || null,
      } as any).eq("id", dealId);

      await logDealEvent({
        dealId,
        clientId: clientId ?? undefined,
        eventType: "deal_deferred",
        description: `Odłożono na później: ${reason}${deferredUntil ? ` (do ${deferredUntil})` : ""}`,
        userId: user?.id,
        metadata: { reason, deferred_until: deferredUntil, trigger: "wrong_number", auto: true },
      });

      await logTimelineEvent({
        eventType: "deal_deferred",
        title: `Transakcja odłożona na później`,
        description: `Powód: ${reason}${deferredUntil ? ` · Przypomnienie: ${deferredUntil}` : ""}`,
        clientId,
        dealId,
        entityType: "deal",
        entityId: dealId,
        userId: user?.id,
        metadata: { reason, deferred_until: deferredUntil, trigger: "wrong_number" },
      });

      toast({ title: "Transakcja odłożona na później" });
      onOpenChange(false);
      onComplete();
    } else if (choice === "next_step") {
      setQuickFormOpen(true);
    }
  };

  const handleQuickFormSaved = () => {
    setQuickFormOpen(false);
    onOpenChange(false);
    onComplete();
  };

  const canConfirm = choice === "lost" || choice === "deferred" || choice === "next_step";

  const QUICK_TYPES: QuickActivityType[] = ["call", "meeting", "email", "task"];

  return (
    <>
      <Dialog open={open && !quickFormOpen} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-sm" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              Błędny numer – co dalej?
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Telefon zakończony wynikiem „Błędny numer". Wybierz dalsze działanie dla tej transakcji:
            </p>

            <div className="grid gap-2">
              <button
                onClick={() => { setChoice("lost"); setSelectedReason(""); }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-all text-sm ${
                  choice === "lost"
                    ? "border-destructive bg-destructive/5 text-destructive font-medium"
                    : "border-border hover:bg-muted/50 text-foreground"
                }`}
              >
                <XCircle className="h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Oznacz jako Przegrane</p>
                  <p className="text-xs text-muted-foreground">Zamknij transakcję z powodu: Błędny numer</p>
                </div>
              </button>

              <button
                onClick={() => { setChoice("deferred"); setSelectedReason(""); }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-all text-sm ${
                  choice === "deferred"
                    ? "border-amber-500 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 font-medium"
                    : "border-border hover:bg-muted/50 text-foreground"
                }`}
              >
                <Clock className="h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Odłóż na później</p>
                  <p className="text-xs text-muted-foreground">Ustaw przypomnienie i wróć do klienta</p>
                </div>
              </button>

              <button
                onClick={() => { setChoice("next_step"); }}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border text-left transition-all text-sm ${
                  choice === "next_step"
                    ? "border-primary bg-primary/5 text-primary font-medium"
                    : "border-border hover:bg-muted/50 text-foreground"
                }`}
              >
                <CalendarPlus className="h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Zaplanuj kolejny krok</p>
                  <p className="text-xs text-muted-foreground">Zaplanuj nowe działanie dla tej transakcji</p>
                </div>
              </button>
            </div>

            {choice === "lost" && lostReasons.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs">Powód przegranej</Label>
                <Select value={selectedReason} onValueChange={setSelectedReason}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Błędny numer (domyślnie)" />
                  </SelectTrigger>
                  <SelectContent>
                    {lostReasons.map(r => (
                      <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {choice === "deferred" && (
              <div className="space-y-2">
                {deferredReasons.length > 0 && (
                  <div className="space-y-1">
                    <Label className="text-xs">Powód odroczenia</Label>
                    <Select value={selectedReason} onValueChange={setSelectedReason}>
                      <SelectTrigger className="h-8 text-sm">
                        <SelectValue placeholder="Błędny numer – do weryfikacji" />
                      </SelectTrigger>
                      <SelectContent>
                        {deferredReasons.map(r => (
                          <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1">
                  <Label className="text-xs">Przypomnienie (data)</Label>
                  <Input
                    type="date"
                    value={deferredUntil}
                    onChange={e => setDeferredUntil(e.target.value)}
                    className="h-8 text-sm"
                  />
                </div>
              </div>
            )}

            {choice === "next_step" && (
              <div className="space-y-1">
                <Label className="text-xs">Typ działania</Label>
                <div className="flex gap-2">
                  {QUICK_TYPES.map(t => (
                    <Button
                      key={t}
                      size="sm"
                      variant={quickFormType === t ? "default" : "outline"}
                      className="flex-1 text-xs h-8"
                      onClick={() => setQuickFormType(t)}
                    >
                      {t === "call" ? "Telefon" : t === "meeting" ? "Spotkanie" : t === "email" ? "E-mail" : "Zadanie"}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                Anuluj
              </Button>
              <Button
                className="flex-1"
                disabled={!canConfirm}
                onClick={handleConfirm}
              >
                Zapisz
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {quickFormOpen && (
        <ActivityQuickForm
          open={quickFormOpen}
          onOpenChange={(v) => {
            if (!v) {
              setQuickFormOpen(false);
              onOpenChange(false);
              onComplete();
            }
          }}
          activityType={quickFormType}
          dealId={dealId}
          clientId={clientId ?? undefined}
          onCreated={handleQuickFormSaved}
        />
      )}
    </>
  );
}
