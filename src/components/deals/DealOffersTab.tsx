import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toLocalDateStr, addLocalDays } from "@/utils/datePresets";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { FileText, Plus, Trash2, Star, XCircle, Archive, Send, CheckCircle2, Undo2, RotateCcw, Eye } from "lucide-react";
import OfferViewDialog from "@/components/offers/OfferViewDialog";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

import { logTimelineEvent } from "@/utils/timelineLogger";
import { syncProcurementItems } from "@/utils/procurementSync";

type OfferStatus = "draft" | "sent" | "in_play" | "accepted" | "rejected" | "archived";

const STATUS_CONFIG: Record<OfferStatus, { label: string; icon: string; variant: string; color: string }> = {
  accepted: { label: "Zaakceptowane", icon: "✅", variant: "default", color: "text-green-700" },
  in_play: { label: "W grze", icon: "⭐", variant: "outline", color: "text-yellow-600" },
  sent: { label: "Wysłane", icon: "📤", variant: "outline", color: "text-blue-600" },
  draft: { label: "Szkic", icon: "📝", variant: "secondary", color: "text-muted-foreground" },
  rejected: { label: "Odrzucone", icon: "❌", variant: "destructive", color: "text-destructive" },
  archived: { label: "Archiwum", icon: "🗄", variant: "outline", color: "text-muted-foreground" },
};

const FILTER_TABS: { key: OfferStatus | "all"; label: string; icon: string }[] = [
  { key: "all", label: "Wszystkie", icon: "📋" },
  { key: "accepted", label: "Zaakceptowane", icon: "✅" },
  { key: "in_play", label: "W grze", icon: "⭐" },
  { key: "sent", label: "Wysłane", icon: "📤" },
  { key: "draft", label: "Szkic", icon: "📝" },
  { key: "rejected", label: "Odrzucone", icon: "❌" },
  { key: "archived", label: "Archiwum", icon: "🗄" },
];

interface DealOffersTabProps {
  dealId: string;
  dealTitle: string;
  clientId?: string;
  offers: any[];
  profiles: Record<string, string>;
  onReload: () => void;
  onUpdated: () => void;
  onCloseDialog: () => void;
}

export default function DealOffersTab({ dealId, dealTitle, clientId, offers, profiles, onReload, onUpdated, onCloseDialog }: DealOffersTabProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<OfferStatus | "all">("all");
  const [quickOfferOpen, setQuickOfferOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickDesc, setQuickDesc] = useState("");
  const [quickQty, setQuickQty] = useState("1");
  const [quickPrice, setQuickPrice] = useState("");
  const [quickSaving, setQuickSaving] = useState(false);

  // Confirmation dialogs
  const [confirmAction, setConfirmAction] = useState<{ type: string; offer: any; message: string; description: string } | null>(null);
  const [previewOffer, setPreviewOffer] = useState<any>(null);
  const [revertAcceptOpen, setRevertAcceptOpen] = useState<any>(null);
  const [revertAcceptTarget, setRevertAcceptTarget] = useState<"in_play" | "sent">("in_play");

  const filtered = filter === "all" ? offers : offers.filter(o => o.status === filter);

  const acceptedOffers = offers.filter(o => o.status === "accepted");
  const inPlayOffers = offers.filter(o => o.status === "in_play");
  const sentOffers = offers.filter(o => o.status === "sent");
  const draftOffers = offers.filter(o => o.status === "draft");
  const acceptedTotal = acceptedOffers.reduce((s: number, o: any) => s + (Number(o.total_net) || 0), 0);

  const recalcDealValue = async () => {
    const { data: allOffers } = await supabase.from("offers").select("total_net, status").eq("deal_id", dealId);
    const accepted = (allOffers ?? []).filter((o: any) => o.status === "accepted");
    const totalNet = accepted.reduce((s: number, o: any) => s + (Number(o.total_net) || 0), 0);
    await supabase.from("deals").update({ value: totalNet || null } as any).eq("id", dealId);
  };

  const STATUS_LABELS_PL: Record<string, string> = {
    draft: "Szkic", sent: "Wysłane", in_play: "W grze",
    accepted: "Zaakceptowana", rejected: "Odrzucona", archived: "Archiwum", deleted: "Usunięta",
  };

  const logOfferEvent = async (action: string, offer: any, newStatus: string, eventType: string, oldStatus?: string) => {
    // Deduplication: skip if identical event (same offer, same event_type, same new_status) logged in last 5 seconds
    const fiveSecondsAgo = new Date(Date.now() - 5000).toISOString();
    const { data: recent } = await supabase
      .from("events")
      .select("id, metadata")
      .eq("deal_id", dealId)
      .eq("event_type", eventType)
      .eq("entity_id", offer.id)
      .gte("created_at", fiveSecondsAgo)
      .limit(5);
    const isDuplicate = (recent ?? []).some((r: any) => r.metadata?.new_status === newStatus);
    if (isDuplicate) return;

    const oldLabel = oldStatus ? STATUS_LABELS_PL[oldStatus] || oldStatus : null;
    const newLabel = STATUS_LABELS_PL[newStatus] || newStatus;
    const desc = oldLabel
      ? `Oferta ${offer.title}: ${oldLabel} → ${newLabel}${offer.total_net ? ` (${Number(offer.total_net).toLocaleString("pl-PL")} PLN netto)` : ""}`
      : `${action}: ${offer.title}${offer.total_net ? ` (${Number(offer.total_net).toLocaleString("pl-PL")} PLN netto)` : ""}`;

    await logTimelineEvent({
      eventType: eventType as any,
      title: action,
      description: desc,
      clientId,
      dealId,
      entityType: "offer",
      entityId: offer.id,
      userId: user?.id,
      metadata: { offer_id: offer.id, old_status: oldStatus || null, new_status: newStatus },
    });
  };

  const validateAmount = (offer: any, targetStatus: string): boolean => {
    if ((targetStatus === "in_play" || targetStatus === "accepted") && !offer.total_net) {
      toast({ title: "Brak kwoty netto", description: 'Oferta musi mieć kwotę netto, aby zmienić status na "W grze" lub "Zaakceptowana".', variant: "destructive" });
      return false;
    }
    return true;
  };

  // --- Status actions with confirmations ---

  const handleSend = async (offer: any) => {
    if (offer.status === "sent") {
      setConfirmAction({ type: "revert_sent", offer, message: "Cofnąć status wysłane?", description: "Oferta wróci do statusu Szkic." });
      return;
    }
    const prevStatus = offer.status;

    // A) Update status to "sent"
    await supabase.from("offers").update({ status: "sent", sent_at: new Date().toISOString(), sent_by: user?.id } as any).eq("id", offer.id);

    // A2) Clear new_offer_in_progress flag
    await supabase.from("deals").update({ new_offer_in_progress: false } as any).eq("id", dealId);
    await logTimelineEvent({
      eventType: "deal_updated",
      title: "Nowa oferta wysłana → zdjęto znacznik 'W trakcie: nowa oferta'",
      clientId, dealId, entityType: "deal", entityId: dealId, userId: user?.id,
    });

    // B) ALWAYS log the send event (history entry for status change)
    await logOfferEvent("Wysłano ofertę", offer, "sent", "offer_sent", prevStatus);

    // C) Follow-up with deduplication (FOLLOWUP_OFFER context)
    const now = new Date();
    const todayStr = toLocalDateStr(now);

    // Check for existing open follow-up with FOLLOWUP_OFFER tag or title
    const { data: existingActivities } = await supabase
      .from("activities")
      .select("id, title, activity_type, due_date, due_time, metadata, description")
      .eq("deal_id", dealId)
      .eq("status", "open")
      .in("activity_type", ["call", "email"]);

    const existingFollowUp = (existingActivities ?? []).find((e: any) => {
      const hasTag = e.metadata?.followup_context === "FOLLOWUP_OFFER";
      const hasTitle = (e.title || "").includes("Follow-up po ofercie");
      const isFuture = e.due_date && e.due_date >= todayStr;
      return (hasTag || hasTitle) && isFuture;
    });

    if (existingFollowUp) {
      // Update existing follow-up note instead of creating duplicate
      const existingDesc = existingFollowUp.description || "";
      const appendNote = `Oferta wysłana: ${offer.title} (potwierdzenie)`;
      const newDesc = existingDesc ? `${existingDesc}\n${appendNote}` : appendNote;

      await supabase.from("activities").update({
        description: newDesc,
        metadata: { ...(existingFollowUp.metadata as any || {}), followup_context: "FOLLOWUP_OFFER", last_offer_sent: offer.id },
      } as any).eq("id", existingFollowUp.id);

      await logTimelineEvent({
        eventType: "activity_updated",
        title: `Oferta wysłana – follow-up już zaplanowany (bez duplikatu)`,
        description: `Zaktualizowano istniejący follow-up: ${existingFollowUp.title}`,
        clientId, dealId,
        entityType: "activity",
        entityId: existingFollowUp.id,
        userId: user?.id,
        metadata: { source: "offer_send", offer_id: offer.id, followup_context: "FOLLOWUP_OFFER" },
      });

      toast({ title: "Oferta wysłana", description: "Follow-up już zaplanowany – zaktualizowano (bez duplikatu)." });
    } else {
      // Create new follow-up
      const followUpDate = toLocalDateStr(addLocalDays(now, 3));
      const followUpTitle = "Telefon: Follow-up po ofercie";

      await supabase.from("activities").insert({
        deal_id: dealId, client_id: clientId || null, activity_type: "call" as any,
        title: followUpTitle,
        description: `Automatyczny follow-up po wysłaniu oferty: ${offer.title}`,
        due_date: followUpDate, due_time: "10:00",
        status: "open", priority: "medium",
        created_by: user?.id || null, assigned_to: user?.id || null,
        metadata: { followup_context: "FOLLOWUP_OFFER", source_offer_id: offer.id },
      } as any);

      await logTimelineEvent({
        eventType: "activity_created",
        title: `Utworzono follow-up po ofercie: Telefon, termin ${followUpDate}`,
        description: `Automatyczny follow-up po wysłaniu oferty: ${offer.title}, termin: ${followUpDate} 10:00`,
        clientId, dealId,
        entityType: "activity",
        userId: user?.id,
        metadata: { source: "offer_send", offer_id: offer.id, followup_context: "FOLLOWUP_OFFER" },
      });

      toast({ title: "Oferta wysłana", description: `Follow-up zaplanowany na ${followUpDate}` });
    }

    onReload(); onUpdated();
  };

  const handleToggleInPlay = async (offer: any) => {
    if (offer.status === "in_play") {
      const newStatus = offer.sent_at ? "sent" : "draft";
      await supabase.from("offers").update({ status: newStatus }).eq("id", offer.id);
      await logOfferEvent("Usunięto z W grze", offer, newStatus, "offer_in_play", "in_play");
    } else {
      if (!validateAmount(offer, "in_play")) return;
      const prevStatus = offer.status;
      await supabase.from("offers").update({ status: "in_play" }).eq("id", offer.id);
      await logOfferEvent("Oznaczono jako W grze", offer, "in_play", "offer_in_play", prevStatus);
    }
    onReload(); onUpdated();
  };

  const handleAccept = async (offer: any) => {
    if (offer.status === "accepted") {
      setRevertAcceptOpen(offer);
      setRevertAcceptTarget("in_play");
      return;
    }
    if (!validateAmount(offer, "accepted")) return;
    const prevStatus = offer.status;
    await supabase.from("offers").update({ status: "accepted" }).eq("id", offer.id);
    await recalcDealValue();
    await logOfferEvent("Zaakceptowano ofertę", offer, "accepted", "offer_accepted", prevStatus);
    await syncProcurementItems(dealId);
    onReload(); onUpdated();
    toast({ title: "Oferta zaakceptowana" });
  };

  const handleReject = async (offer: any) => {
    if (offer.status === "rejected") {
      // Toggle: revert rejection
      setConfirmAction({ type: "revert_rejected", offer, message: "Cofnąć odrzucenie?", description: "Oferta wróci do statusu Szkic." });
      return;
    }
    setConfirmAction({ type: "reject", offer, message: "Odrzucić ofertę?", description: `Oferta "${offer.title}" zostanie oznaczona jako odrzucona.` });
  };

  const handleArchive = async (offer: any) => {
    const prevStatus = offer.status;
    await supabase.from("offers").update({ status: "archived" }).eq("id", offer.id);
    await logOfferEvent("Zarchiwizowano ofertę", offer, "archived", "offer_archived", prevStatus);
    onReload(); onUpdated();
    toast({ title: "Oferta zarchiwizowana" });
  };

  const handleDelete = async (offer: any) => {
    setConfirmAction({ type: "delete", offer, message: "Usunąć ofertę trwale?", description: `Oferta "${offer.title}" zostanie usunięta bezpowrotnie. Tej operacji nie można cofnąć.` });
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    const { type, offer } = confirmAction;

    if (type === "reject") {
      const prevStatus = offer.status;
      await supabase.from("offers").update({ status: "rejected" }).eq("id", offer.id);
      await recalcDealValue();
      await logOfferEvent("Odrzucono ofertę", offer, "rejected", "offer_rejected", prevStatus);
      onReload(); onUpdated();
      toast({ title: "Oferta odrzucona" });
    } else if (type === "revert_sent") {
      await supabase.from("offers").update({ status: "draft" }).eq("id", offer.id);
      await logOfferEvent("Cofnięto status wysłane", offer, "draft", "offer_created", "sent");
      onReload(); onUpdated();
      toast({ title: "Status cofnięty do Szkic" });
    } else if (type === "revert_rejected") {
      await supabase.from("offers").update({ status: "draft" }).eq("id", offer.id);
      await logOfferEvent("Cofnięto odrzucenie", offer, "draft", "offer_created", "rejected");
      onReload(); onUpdated();
      toast({ title: "Odrzucenie cofnięte" });
    } else if (type === "delete") {
      await supabase.from("offers").delete().eq("id", offer.id);
      await recalcDealValue();
      await logOfferEvent("Usunięto ofertę", offer, "deleted", "offer_deleted", "archived");
      onReload(); onUpdated();
      toast({ title: "Oferta usunięta trwale" });
    }
    setConfirmAction(null);
  };

  const getNextVersion = () => {
    const maxVersion = offers.reduce((max: number, o: any) => Math.max(max, Number(o.version) || 0), 0);
    return maxVersion + 1;
  };

  const handleQuickOfferSave = async () => {
    if (!quickTitle.trim() || !quickPrice.trim()) return;
    const price = parseFloat(quickPrice);
    if (!price || price <= 0) { toast({ title: "Podaj poprawną cenę netto", variant: "destructive" }); return; }
    setQuickSaving(true);

    const { data: newOffer, error } = await supabase.from("offers").insert({
      deal_id: dealId,
      title: quickTitle.trim(),
      status: "draft",
      items: [{ lp: 1, name: quickTitle.trim(), description: quickDesc.trim(), unit: "szt.", qty: parseFloat(quickQty) || 1 }],
      total_net: price * (parseFloat(quickQty) || 1),
      total_gross: price * (parseFloat(quickQty) || 1) * 1.23,
      sort_order: offers.length,
      version: getNextVersion(),
      created_by: user?.id || null,
    } as any).select().single();

    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      await logOfferEvent("Dodano ofertę dodatkową (szybką)", newOffer, "draft", "offer_created");
      toast({ title: "Oferta dodatkowa dodana" });
    }

    setQuickSaving(false);
    setQuickOfferOpen(false);
    setQuickTitle(""); setQuickDesc(""); setQuickQty("1"); setQuickPrice("");
    onReload(); onUpdated();
  };

  const handleRestore = async (offer: any) => {
    await supabase.from("offers").update({ status: "draft" }).eq("id", offer.id);
    await logOfferEvent("Przywrócono ofertę z archiwum", offer, "draft", "offer_created", "archived");
    onReload(); onUpdated();
    toast({ title: "Oferta przywrócona do Szkic" });
  };

  const getStatusBadge = (status: string) => {
    const cfg = STATUS_CONFIG[status as OfferStatus] ?? STATUS_CONFIG.draft;
    return <Badge variant={cfg.variant as any} className={`text-[10px] h-5 px-1.5 ${cfg.color}`}>{cfg.icon} {cfg.label}</Badge>;
  };

  // Determine which actions to show per offer status
  const getOfferActions = (o: any) => {
    const status = o.status as OfferStatus;
    const actions: React.ReactNode[] = [];

    const TipBtn = ({ tip, children, ...props }: { tip: string; children: React.ReactNode } & React.ComponentProps<typeof Button>) => (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button size="sm" variant="ghost" {...props}>{children}</Button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">{tip}</TooltipContent>
      </Tooltip>
    );

    // Preview
    actions.push(
      <TipBtn key="preview" tip="Podgląd" className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground hover:bg-muted" onClick={() => setPreviewOffer(o)}>
        <Eye className="h-3.5 w-3.5" />
      </TipBtn>
    );
    if (status === "draft" || status === "in_play") {
      actions.push(
        <TipBtn key="send" tip="Wyślij ofertę" className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-50" onClick={() => handleSend(o)}>
          <Send className="h-3.5 w-3.5" />
        </TipBtn>
      );
    } else if (status === "sent") {
      actions.push(
        <TipBtn key="unsend" tip="Cofnij wysłanie" className="h-7 w-7 p-0 text-blue-600 bg-blue-50" onClick={() => handleSend(o)}>
          <Undo2 className="h-3.5 w-3.5" />
        </TipBtn>
      );
    }

    // In play toggle
    if (status !== "accepted" && status !== "archived") {
      actions.push(
        <TipBtn key="inplay" tip={status === "in_play" ? "Usuń z W grze" : "Oznacz jako W grze"}
          className={`h-7 w-7 p-0 ${status === "in_play" ? "text-yellow-600 bg-yellow-50" : "text-yellow-600 hover:bg-yellow-50"}`}
          onClick={() => handleToggleInPlay(o)}
        >
          <Star className={`h-3.5 w-3.5 ${status === "in_play" ? "fill-current" : ""}`} />
        </TipBtn>
      );
    }

    // Accept / Revert accept
    if (status === "accepted") {
      actions.push(
        <TipBtn key="unaccept" tip="Cofnij akceptację" className="h-7 w-7 p-0 text-green-700 bg-green-50" onClick={() => handleAccept(o)}>
          <Undo2 className="h-3.5 w-3.5" />
        </TipBtn>
      );
    } else if (status !== "archived") {
      actions.push(
        <TipBtn key="accept" tip="Zaakceptuj ofertę" className="h-7 w-7 p-0 text-green-700 hover:bg-green-50" onClick={() => handleAccept(o)}>
          <CheckCircle2 className="h-3.5 w-3.5" />
        </TipBtn>
      );
    }

    // Reject / Revert reject
    if (status === "rejected") {
      actions.push(
        <TipBtn key="unreject" tip="Cofnij odrzucenie" className="h-7 w-7 p-0 text-muted-foreground hover:bg-muted" onClick={() => handleReject(o)}>
          <Undo2 className="h-3.5 w-3.5" />
        </TipBtn>
      );
    } else if (status !== "archived" && status !== "accepted") {
      actions.push(
        <TipBtn key="reject" tip="Odrzuć ofertę" className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10" onClick={() => handleReject(o)}>
          <XCircle className="h-3.5 w-3.5" />
        </TipBtn>
      );
    }

    // Archive
    if (status !== "archived") {
      actions.push(
        <TipBtn key="archive" tip="Archiwizuj" className="h-7 w-7 p-0 text-muted-foreground hover:bg-muted" onClick={() => handleArchive(o)}>
          <Archive className="h-3.5 w-3.5" />
        </TipBtn>
      );
    }

    // Archived: Restore + Delete
    if (status === "archived") {
      actions.push(
        <TipBtn key="restore" tip="Przywróć ze schowka" className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-50" onClick={() => handleRestore(o)}>
          <RotateCcw className="h-3.5 w-3.5" />
        </TipBtn>
      );
      actions.push(
        <TipBtn key="delete" tip="Usuń trwale" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => handleDelete(o)}>
          <Trash2 className="h-3.5 w-3.5" />
        </TipBtn>
      );
    }

    return actions;
  };

  return (
    <div className="space-y-4 mt-4">
      {/* Summary box */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground font-medium">Suma zaakceptowanych (netto)</p>
              <p className="text-xl font-bold text-primary">{acceptedTotal.toLocaleString("pl-PL")} PLN</p>
            </div>
            <div className="flex gap-4 text-xs text-muted-foreground">
              <div className="text-center">
                <p className="text-lg font-bold text-green-700">{acceptedOffers.length}</p>
                <p>zaakceptowane</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-yellow-600">{inPlayOffers.length}</p>
                <p>w grze</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-blue-600">{sentOffers.length}</p>
                <p>wysłane</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-muted-foreground">{draftOffers.length}</p>
                <p>szkice</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter tabs + actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1 flex-wrap">
          {FILTER_TABS.map(tab => {
            const count = tab.key === "all" ? offers.length : offers.filter(o => o.status === tab.key).length;
            return (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors flex items-center gap-1 ${
                  filter === tab.key
                    ? "bg-primary/10 border-primary/30 text-primary font-medium"
                    : "border-border hover:bg-muted text-muted-foreground"
                }`}
              >
                <span>{tab.icon}</span> {tab.label}
                {count > 0 && <span className="ml-0.5 text-[10px] font-bold">({count})</span>}
              </button>
            );
          })}
        </div>
        <div className="flex gap-1.5 items-center">
          <Button variant="outline" size="sm" className="h-7 text-[11px] gap-1 px-2" onClick={() => setQuickOfferOpen(true)}>
            <Plus className="h-3 w-3" /> Oferta dodatkowa
          </Button>
          <Button size="sm" className="h-7 text-[11px] gap-1 px-2" onClick={() => { onCloseDialog(); navigate(`/offers/generator?deal_id=${dealId}`); }}>
            <FileText className="h-3 w-3" /> Generator KAMAN
          </Button>
        </div>
      </div>

      {/* Offers list */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <span className="text-2xl mb-2">📄</span>
          <p className="text-sm text-muted-foreground">Brak ofert{filter !== "all" ? ` w kategorii: ${STATUS_CONFIG[filter as OfferStatus]?.label}` : ""}</p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {filtered.map(o => {
            const sentByName = o.sent_by ? (profiles[o.sent_by] || "Użytkownik") : null;
            return (
              <div key={o.id} className="flex items-center gap-2.5 py-2 px-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors">
                <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{o.title}</div>
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-0.5 flex-wrap">
                    <span>v{o.version}</span>
                    <span>·</span>
                    <span>{new Date(o.created_at).toLocaleDateString("pl-PL")}</span>
                    {o.total_net != null && <><span>·</span><span className="font-semibold text-foreground">{Number(o.total_net).toLocaleString("pl-PL")} PLN netto</span></>}
                    {o.sent_at && <><span>·</span><span>Wysłana {new Date(o.sent_at).toLocaleDateString("pl-PL")}</span></>}
                    {sentByName && <><span>·</span><span>przez {sentByName}</span></>}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {getStatusBadge(o.status)}
                  {getOfferActions(o)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick offer dialog */}
      <Dialog open={quickOfferOpen} onOpenChange={setQuickOfferOpen}>
        <DialogContent className="max-w-sm" onPointerDownOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="text-base">Oferta dodatkowa (szybka)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Tytuł *</Label>
              <Input value={quickTitle} onChange={e => setQuickTitle(e.target.value)} placeholder="np. Studnia chłonna" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Opis</Label>
              <Textarea value={quickDesc} onChange={e => setQuickDesc(e.target.value)} rows={2} placeholder="Krótki opis..." />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Ilość</Label>
                <Input type="number" value={quickQty} onChange={e => setQuickQty(e.target.value)} min="1" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Cena netto (PLN) *</Label>
                <Input type="number" value={quickPrice} onChange={e => setQuickPrice(e.target.value)} placeholder="0.00" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuickOfferOpen(false)}>Anuluj</Button>
           <Button onClick={handleQuickOfferSave} disabled={quickSaving || !quickTitle.trim() || !quickPrice.trim() || !(parseFloat(quickPrice) > 0)}>
              {quickSaving ? "Zapisywanie..." : "Zapisz"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation dialog */}
      <AlertDialog open={!!confirmAction} onOpenChange={(open) => { if (!open) setConfirmAction(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmAction?.message}</AlertDialogTitle>
            <AlertDialogDescription>{confirmAction?.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <AlertDialogAction onClick={executeConfirmedAction}>Potwierdź</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Offer preview dialog */}
      <OfferViewDialog offer={previewOffer} open={!!previewOffer} onOpenChange={(open) => { if (!open) setPreviewOffer(null); }} />

      {/* Revert acceptance modal with status choice */}
      <Dialog open={!!revertAcceptOpen} onOpenChange={(open) => { if (!open) setRevertAcceptOpen(null); }}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-base">Cofnij akceptację</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Do jakiego statusu cofnąć ofertę „{revertAcceptOpen?.title}"?</p>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => setRevertAcceptTarget("in_play")}
              className={`flex items-center gap-2 p-3 rounded-lg border-2 text-sm transition-all ${
                revertAcceptTarget === "in_play"
                  ? "border-yellow-500/50 bg-yellow-500/5 font-medium"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <Star className="h-4 w-4 text-yellow-600" /> W grze
            </button>
            <button
              onClick={() => setRevertAcceptTarget("sent")}
              className={`flex items-center gap-2 p-3 rounded-lg border-2 text-sm transition-all ${
                revertAcceptTarget === "sent"
                  ? "border-blue-500/50 bg-blue-500/5 font-medium"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              <Send className="h-4 w-4 text-blue-600" /> Wysłane
            </button>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setRevertAcceptOpen(null)}>Anuluj</Button>
            <Button size="sm" onClick={async () => {
              const offer = revertAcceptOpen;
              if (!offer) return;
              await supabase.from("offers").update({ status: revertAcceptTarget }).eq("id", offer.id);
              await recalcDealValue();
              await logOfferEvent("Cofnięto akceptację", offer, revertAcceptTarget, "offer_acceptance_reverted", "accepted");
              await syncProcurementItems(dealId);
              setRevertAcceptOpen(null);
              onReload(); onUpdated();
              toast({ title: "Akceptacja cofnięta", description: `Oferta przeniesiona do: ${revertAcceptTarget === "in_play" ? "W grze" : "Wysłane"}` });
            }}>Potwierdź</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/*
 * SMOKE TEST (manual checklist):
 * 1. Create 3 offers via "Nowa oferta" button — verify all 3 appear in list with unique IDs
 * 2. Set offer 1 to "W grze" (requires total_net) — verify counter updates
 * 3. Set offer 2 to "Zaakceptowana" — verify sum recalculates, contract task created
 * 4. Try to move deal to "Wstępna akceptacja" — should succeed (1 accepted)
 * 5. Reject offer 2 (with confirmation) — verify sum drops, stage blocking re-engages
 * 6. Archive offer 3 — verify "Usuń" button appears only for archived offers
 * 7. Delete archived offer 3 (with confirmation) — verify permanent removal
 * 8. Toggle: click "Wyślij" on sent offer — confirmation to revert to draft
 * 9. Toggle: click "Zaakceptuj" on accepted offer — confirmation to revert
 */
