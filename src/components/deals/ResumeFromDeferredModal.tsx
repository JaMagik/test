import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { logDealEvent } from "@/utils/dealEventLogger";
import { addBusinessDays, toLocalDateStr } from "@/utils/datePresets";
import { RefreshCcw, FileText, CheckCircle2, Phone, MapPin, X, AlertCircle } from "lucide-react";

const GROUP_HANDLOWCY = "e86f9691-64ea-483e-bad6-bae068e48109";

interface ResumeFromDeferredModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dealId: string;
  dealTitle: string;
  clientId?: string;
  currentStageId?: string;
  stages: { id: string; name: string; sort_order: number | null; is_win: boolean; is_loss: boolean }[];
  onDone: () => void;
  onOpenMeetingModal?: () => void;
  onNavigateToOffers?: () => void;
}

const TILES = [
  { key: "update_offer", icon: <FileText className="h-5 w-5" />, label: "Klient chce aktualizacji ceny/oferty", desc: "Przygotuj nową/zaktualizowaną ofertę" },
  { key: "accept", icon: <CheckCircle2 className="h-5 w-5" />, label: "Bez zmian – klient akceptuje", desc: "Przejdź do wstępnej akceptacji" },
  { key: "clarify", icon: <Phone className="h-5 w-5" />, label: "Chce tylko rozmowę / doprecyzowanie", desc: "Zaplanuj follow-up telefoniczny" },
  { key: "meeting", icon: <MapPin className="h-5 w-5" />, label: "Umów spotkanie", desc: "Otwórz modal spotkania" },
  { key: "cancel", icon: <X className="h-5 w-5" />, label: "Anuluj", desc: "Zamknij bez akcji" },
] as const;

type TileKey = typeof TILES[number]["key"];

export default function ResumeFromDeferredModal({
  open, onOpenChange, dealId, dealTitle, clientId, currentStageId, stages, onDone, onOpenMeetingModal, onNavigateToOffers,
}: ResumeFromDeferredModalProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [acceptStep, setAcceptStep] = useState(false);
  const [hasAcceptedOffer, setHasAcceptedOffer] = useState(false);
  const [checkingOffers, setCheckingOffers] = useState(false);

  const activeStages = stages.filter(s => !s.is_win && !s.is_loss).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const findStage = (name: string) => activeStages.find(s => s.name === name);
  const currentSort = activeStages.find(s => s.id === currentStageId)?.sort_order ?? 0;
  const ofertaDoPrzygotowania = findStage("Oferta do przygotowania");
  const wstepnaAkceptacja = findStage("Wstępna akceptacja");

  const clearDeferred = async () => {
    await supabase.from("deals").update({
      is_deferred: false,
      deferred_until: null,
      deferred_reason: null,
      do_not_contact: false,
      do_not_contact_until: null,
      deferred_from_stage_id: null,
    } as any).eq("id", dealId);
    await supabase.from("reminders").delete().eq("deal_id", dealId);
  };

  const handleTile = async (key: TileKey) => {
    if (key === "cancel") {
      onOpenChange(false);
      return;
    }

    if (key === "meeting") {
      // Clear deferred first, then open meeting modal
      setLoading(true);
      await clearDeferred();
      await logTimelineEvent({
        eventType: "deal_resumed",
        title: "Powrót z Na później: umówiono spotkanie",
        clientId, dealId, entityType: "deal", entityId: dealId, userId: user?.id,
      });
      setLoading(false);
      onOpenChange(false);
      onOpenMeetingModal?.();
      onDone();
      return;
    }

    if (key === "accept") {
      // Show the accept step with guidance to Offers tab
      setAcceptStep(true);
      recheckOffers();
      return;
    }

    setLoading(true);
    try {
      await clearDeferred();

      if (key === "update_offer") {
        // Create task "Przygotuj ofertę (aktualizacja)"
        const dueDate = toLocalDateStr(addBusinessDays(new Date(), 2));
        await supabase.from("activities").insert({
          deal_id: dealId,
          client_id: clientId || null,
          activity_type: "task" as any,
          title: "Przygotuj ofertę (aktualizacja)",
          due_date: dueDate,
          due_time: "09:00",
          priority: "medium",
          assignee_type: "group",
          assignee_group_id: GROUP_HANDLOWCY,
          scope: "company",
          status: "open",
          created_by: user?.id,
        } as any);

        // Set new_offer_in_progress flag
        await supabase.from("deals").update({ new_offer_in_progress: true } as any).eq("id", dealId);

        // Move stage if before "Oferta do przygotowania"
        if (ofertaDoPrzygotowania && currentSort < (ofertaDoPrzygotowania.sort_order ?? 5)) {
          await supabase.from("deals").update({ pipeline_stage_id: ofertaDoPrzygotowania.id }).eq("id", dealId);
        }

        await logTimelineEvent({
          eventType: "deal_resumed",
          title: "Powrót z Na później: aktualizacja oferty",
          description: "Utworzono zadanie: Przygotuj ofertę (aktualizacja)",
          clientId, dealId, entityType: "deal", entityId: dealId, userId: user?.id,
        });
        toast({ title: "Wznowiono", description: "Zadanie 'Przygotuj ofertę (aktualizacja)' utworzone" });
      } else if (key === "clarify") {
        // Create phone follow-up
        const tom = new Date();
        tom.setDate(tom.getDate() + 1);
        // Skip Sunday
        if (tom.getDay() === 0) tom.setDate(tom.getDate() + 1);
        const dueDate = toLocalDateStr(tom);

        await supabase.from("activities").insert({
          deal_id: dealId,
          client_id: clientId || null,
          activity_type: "call" as any,
          title: "Follow-up — doprecyzowanie",
          due_date: dueDate,
          due_time: "10:00",
          priority: "medium",
          assignee_type: "group",
          assignee_group_id: GROUP_HANDLOWCY,
          scope: "company",
          status: "open",
          created_by: user?.id,
        } as any);

        await logTimelineEvent({
          eventType: "deal_resumed",
          title: "Powrót z Na później: doprecyzowanie",
          description: "Utworzono telefon: Follow-up — doprecyzowanie",
          clientId, dealId, entityType: "deal", entityId: dealId, userId: user?.id,
        });
        toast({ title: "Wznowiono", description: "Telefon follow-up zaplanowany" });
      }
    } finally {
      setLoading(false);
      onOpenChange(false);
      onDone();
    }
  };

  const executeAccept = async () => {
    setLoading(true);
    try {
      await clearDeferred();

      if (wstepnaAkceptacja) {
        await supabase.from("deals").update({ pipeline_stage_id: wstepnaAkceptacja.id }).eq("id", dealId);
        await logDealEvent({
          dealId, clientId, eventType: "stage_changed",
          description: `Powrót z Na później: bez zmian → Wstępna akceptacja`,
          userId: user?.id,
        });
      }

      await logTimelineEvent({
        eventType: "deal_resumed",
        title: "Przeniesiono do Wstępnej akceptacji (powrót z Na później)",
        clientId, dealId, entityType: "deal", entityId: dealId, userId: user?.id,
      });
      toast({ title: "Wznowiono", description: "Przeniesiono do Wstępna akceptacja" });
    } finally {
      setLoading(false);
      setAcceptStep(false);
      onOpenChange(false);
      onDone();
    }
  };

  const recheckOffers = async () => {
    setCheckingOffers(true);
    const { data } = await supabase.from("offers").select("id, status").eq("deal_id", dealId);
    setHasAcceptedOffer((data ?? []).some((o: any) => o.status === "accepted"));
    setCheckingOffers(false);
  };

  const handleMoveToAcceptStage = async () => {
    if (!hasAcceptedOffer) {
      toast({ title: "Brak zaakceptowanych ofert", description: "Najpierw zaakceptuj co najmniej jedną ofertę w zakładce Oferty", variant: "destructive" });
      return;
    }
    await executeAccept();
  };

  if (acceptStep) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" /> Klient akceptuje
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border border-border">
              <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <p className="text-sm text-muted-foreground">
                Aby przejść do Wstępnej akceptacji, zaznacz w zakładce Oferty co najmniej jedną ofertę jako <strong>ZAAKCEPTOWANA</strong>.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  logTimelineEvent({
                    eventType: "deal_resumed",
                    title: "Powrót z Na później: klient akceptuje → przejście do Oferty (wymagane zaakceptowane oferty)",
                    clientId, dealId, entityType: "deal", entityId: dealId, userId: user?.id,
                  });
                  onOpenChange(false);
                  onNavigateToOffers?.();
                }}
              >
                Przejdź do Oferty
              </Button>
              <Button
                size="sm"
                onClick={handleMoveToAcceptStage}
                disabled={loading || checkingOffers || !hasAcceptedOffer}
              >
                Przenieś do Wstępnej akceptacji
              </Button>
              {!hasAcceptedOffer && !checkingOffers && (
                <p className="text-xs text-destructive text-center">Brak zaakceptowanych ofert</p>
              )}
              <Button size="sm" variant="ghost" onClick={() => recheckOffers()}>
                Sprawdź ponownie
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setAcceptStep(false)}>Wróć</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <RefreshCcw className="h-5 w-5 text-primary" /> Powrót klienta
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Co chce klient?</p>
        <div className="grid gap-2">
          {TILES.map(tile => (
            <button
              key={tile.key}
              disabled={loading}
              onClick={() => handleTile(tile.key)}
              className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-colors hover:bg-muted/60 ${
                tile.key === "cancel" ? "border-border text-muted-foreground" : "border-border hover:border-primary/40"
              }`}
            >
              <span className={tile.key === "cancel" ? "text-muted-foreground" : "text-primary"}>{tile.icon}</span>
              <div className="min-w-0">
                <div className="text-sm font-medium">{tile.label}</div>
                <div className="text-xs text-muted-foreground">{tile.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
