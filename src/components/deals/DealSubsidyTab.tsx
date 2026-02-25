/**
 * DealSubsidyTab – zakładka "Dotacja" w karcie transakcji.
 * Widoczna tylko dla transakcji z financing_type = DOTACJA.
 * 
 * Sekcje:
 * A) Podstawy (tryb PIT/PREFIN, termin operatora, WOD status)
 * B) Umowa / dyspozycja / zaliczka + licznik 120 dni
 * C) WOP-y (lista z edycją)
 * D) Akcje (Start realizacji, Zamknij dotację)
 */
import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Play, Plus, Save, Clock, AlertTriangle, CheckCircle2, FileText, Landmark, Banknote, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { logDealEvent } from "@/utils/dealEventLogger";

const SUBSIDY_STAGE_LABELS: Record<string, string> = {
  TERMIN_U_OPERATORA: "Termin u operatora",
  PRZYGOTOWANIE_DOKUMENTOW: "Przygotowanie dokumentów",
  ZLOZONY_WOD: "Złożony WOD",
  POPRAWKI: "Poprawki",
  OCZEKIWANIE_NA_UMOWE: "Oczekiwanie na umowę",
  DYSPOZYCJA: "Dyspozycja",
  OCZEKIWANIE_NA_ZALICZKE: "Oczekiwanie na zaliczkę",
  LICZNIK_120_DNI: "Licznik 120 dni",
  WOPY: "WOP-y",
  ZAKONCZONE_DOTACJA: "Zakończone",
};

const WOD_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Szkic",
  SUBMITTED: "Złożony",
  CORRECTION: "Poprawki",
  ACCEPTED: "Zaakceptowany",
  REJECTED: "Odrzucony",
};

const WOP_STATUS_LABELS: Record<string, string> = {
  PLANOWANY: "Planowany",
  W_TRAKCIE: "W trakcie",
  ZLOZONY: "Złożony",
  POPRAWKI: "Poprawki",
  ROZLICZONY: "Rozliczony",
};

interface Props {
  dealId: string;
  deal: any;
  onUpdated: () => void;
}

export default function DealSubsidyTab({ dealId, deal, onUpdated }: Props) {
  const { user } = useAuth();
  const [subsidyCase, setSubsidyCase] = useState<any>(null);
  const [wops, setWops] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [startRealizacjaConfirm, setStartRealizacjaConfirm] = useState(false);
  const [closeSubsidyConfirm, setCloseSubsidyConfirm] = useState(false);

  // Editable fields
  const [stage, setStage] = useState("");
  const [operatorVisitAt, setOperatorVisitAt] = useState("");
  const [wodStatus, setWodStatus] = useState("DRAFT");
  const [wodSubmittedAt, setWodSubmittedAt] = useState("");
  const [agreementReceivedAt, setAgreementReceivedAt] = useState("");
  const [dispositionSignedAt, setDispositionSignedAt] = useState("");
  const [dispositionSentAt, setDispositionSentAt] = useState("");
  const [advanceReceivedAt, setAdvanceReceivedAt] = useState("");
  const [notes, setNotes] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    const [caseRes, wopsRes] = await Promise.all([
      supabase.from("subsidy_cases").select("*").eq("deal_id", dealId).maybeSingle(),
      supabase.from("subsidy_wops").select("*").eq("is_active", true).order("wop_no"),
    ]);

    const sc = caseRes.data;
    if (sc) {
      setSubsidyCase(sc);
      setStage(sc.subsidy_stage);
      setOperatorVisitAt(sc.operator_visit_at ? sc.operator_visit_at.slice(0, 16) : "");
      setWodStatus(sc.wod_status);
      setWodSubmittedAt(sc.wod_submitted_at ? sc.wod_submitted_at.slice(0, 10) : "");
      setAgreementReceivedAt(sc.agreement_received_at ? sc.agreement_received_at.slice(0, 10) : "");
      setDispositionSignedAt(sc.disposition_signed_at ? sc.disposition_signed_at.slice(0, 10) : "");
      setDispositionSentAt(sc.disposition_sent_at ? sc.disposition_sent_at.slice(0, 10) : "");
      setAdvanceReceivedAt(sc.advance_received_at ? sc.advance_received_at.slice(0, 10) : "");
      setNotes(sc.notes || "");

      // Load wops for this case
      const { data: wopsData } = await supabase
        .from("subsidy_wops")
        .select("*")
        .eq("case_id", sc.id)
        .eq("is_active", true)
        .order("wop_no");
      setWops(wopsData ?? []);
    } else {
      setSubsidyCase(null);
      setWops([]);
    }
    setLoading(false);
  }, [dealId]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSave = async () => {
    if (!subsidyCase) return;
    setSaving(true);
    await supabase.from("subsidy_cases").update({
      subsidy_stage: stage,
      operator_visit_at: operatorVisitAt ? new Date(operatorVisitAt).toISOString() : null,
      wod_status: wodStatus,
      wod_submitted_at: wodSubmittedAt || null,
      agreement_received_at: agreementReceivedAt || null,
      disposition_signed_at: dispositionSignedAt || null,
      disposition_sent_at: dispositionSentAt || null,
      advance_received_at: advanceReceivedAt || null,
      notes: notes || null,
    } as any).eq("id", subsidyCase.id);
    setSaving(false);
    toast({ title: "Zapisano dane dotacji" });
    loadData();
  };

  const handleAddWop = async () => {
    if (!subsidyCase) return;
    const nextNo = wops.length > 0 ? Math.max(...wops.map(w => w.wop_no)) + 1 : 1;
    await supabase.from("subsidy_wops").insert({
      case_id: subsidyCase.id,
      wop_no: nextNo,
      status: "PLANOWANY",
    } as any);
    toast({ title: `Dodano WOP ${nextNo}` });
    loadData();
  };

  const handleUpdateWop = async (wopId: string, updates: Record<string, any>) => {
    await supabase.from("subsidy_wops").update(updates as any).eq("id", wopId);
    loadData();
  };

  const handleDeleteWop = async (wopId: string) => {
    await supabase.from("subsidy_wops").update({ is_active: false } as any).eq("id", wopId);
    toast({ title: "Usunięto WOP" });
    loadData();
  };

  const handleStartRealizacja = async () => {
    setStartRealizacjaConfirm(false);
    // Find Realizacja pipeline and first stage
    const { data: pipeline } = await supabase.from("pipelines").select("id").eq("name", "Realizacja").maybeSingle();
    if (!pipeline) { toast({ title: "Błąd", description: "Pipeline Realizacja nie znaleziony", variant: "destructive" }); return; }
    const { data: firstStage } = await supabase.from("pipeline_stages").select("id").eq("pipeline_id", pipeline.id).eq("name", "Do realizacji").maybeSingle();
    if (!firstStage) { toast({ title: "Błąd", description: "Etap 'Do realizacji' nie znaleziony", variant: "destructive" }); return; }

    await supabase.from("deals").update({
      realization_enabled: true,
      pipeline_id: pipeline.id,
      pipeline_stage_id: firstStage.id,
    } as any).eq("id", dealId);

    await logDealEvent({ dealId, clientId: deal?.client_id, eventType: "stage_changed", description: "Dotacja → Start realizacji (montaż)", userId: user?.id });
    await logTimelineEvent({ eventType: "deal_stage_changed", title: "Start realizacji z dotacji", description: "Uruchomiono proces realizacji (montaż) z poziomu dotacji", clientId: deal?.client_id, dealId, entityType: "deal", entityId: dealId, userId: user?.id });

    toast({ title: "Realizacja uruchomiona", description: "Transakcja pojawiła się na tablicy Realizacja." });
    onUpdated();
  };

  const handleCloseSubsidy = async () => {
    setCloseSubsidyConfirm(false);
    if (!subsidyCase) return;
    await supabase.from("subsidy_cases").update({ subsidy_stage: "ZAKONCZONE_DOTACJA" } as any).eq("id", subsidyCase.id);
    setStage("ZAKONCZONE_DOTACJA");
    await logDealEvent({ dealId, clientId: deal?.client_id, eventType: "stage_changed", description: "Dotacja zamknięta", userId: user?.id });
    await logTimelineEvent({ eventType: "deal_stage_changed", title: "Dotacja zamknięta", description: "Proces dotacji został zakończony", clientId: deal?.client_id, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
    toast({ title: "Dotacja zamknięta" });
    loadData();
  };

  // Create case if doesn't exist yet
  const handleCreateCase = async () => {
    await supabase.from("subsidy_cases").insert({ deal_id: dealId } as any);
    toast({ title: "Utworzono sprawę dotacji" });
    loadData();
  };

  if (loading) return <div className="py-8 text-center text-sm text-muted-foreground">Ładowanie...</div>;

  if (!subsidyCase) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3">
        <Landmark className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Brak sprawy dotacji dla tej transakcji</p>
        <Button onClick={handleCreateCase} className="gap-1.5">
          <Plus className="h-4 w-4" /> Utwórz sprawę dotacji
        </Button>
      </div>
    );
  }

  // 120-day counter
  const daysRemaining120 = advanceReceivedAt ? (() => {
    const start = new Date(advanceReceivedAt);
    const daysSince = Math.floor((Date.now() - start.getTime()) / (1000 * 60 * 60 * 24));
    return 120 - daysSince;
  })() : null;

  // WOP summary
  const wopExpectedSum = wops.reduce((s, w) => s + (Number(w.own_contribution_expected) || 0), 0);
  const wopPaidSum = wops.reduce((s, w) => s + (Number(w.own_contribution_paid) || 0), 0);
  const wopRemaining = wopExpectedSum - wopPaidSum;

  // Dotation mode from payment_type
  const paymentTypes = Array.isArray(deal?.payment_type) ? deal.payment_type : [];
  const dotEntry = paymentTypes.find((p: any) => p.type === "dotacja");
  const dotationMode = dotEntry?.subtype === "prefinansowanie" ? "PREFIN" : "PIT";

  return (
    <div className="space-y-4 mt-2">
      {/* Section A: Basics */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-primary" /> Podstawy
            </h3>
            <Badge variant={stage === "ZAKONCZONE_DOTACJA" ? "default" : "secondary"} className="text-xs">
              {SUBSIDY_STAGE_LABELS[stage] || stage}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Tryb dotacji</Label>
              <div className="flex gap-2">
                <Badge variant={dotationMode === "PIT" ? "default" : "outline"} className="text-xs">PIT</Badge>
                <Badge variant={dotationMode === "PREFIN" ? "default" : "outline"} className="text-xs">Prefinansowanie</Badge>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Etap dotacji</Label>
              <Select value={stage} onValueChange={setStage}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SUBSIDY_STAGE_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Termin u operatora</Label>
              <Input type="datetime-local" value={operatorVisitAt} onChange={e => setOperatorVisitAt(e.target.value)} className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Status WOD</Label>
              <Select value={wodStatus} onValueChange={setWodStatus}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(WOD_STATUS_LABELS).map(([k, v]) => (
                    <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Data złożenia WOD</Label>
            <Input type="date" value={wodSubmittedAt} onChange={e => setWodSubmittedAt(e.target.value)} className="h-8 text-xs" />
          </div>
        </CardContent>
      </Card>

      {/* Section B: Umowa / dyspozycja / zaliczka */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-1.5">
            <Landmark className="h-4 w-4 text-primary" /> Umowa / Dyspozycja / Zaliczka
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Umowa z funduszem</Label>
              <Input type="date" value={agreementReceivedAt} onChange={e => setAgreementReceivedAt(e.target.value)} className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Dyspozycja podpisana</Label>
              <Input type="date" value={dispositionSignedAt} onChange={e => setDispositionSignedAt(e.target.value)} className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Dyspozycja wysłana</Label>
              <Input type="date" value={dispositionSentAt} onChange={e => setDispositionSentAt(e.target.value)} className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Zaliczka wpłynęła</Label>
              <Input type="date" value={advanceReceivedAt} onChange={e => setAdvanceReceivedAt(e.target.value)} className="h-8 text-xs" />
            </div>
          </div>

          {/* 120-day counter */}
          {daysRemaining120 !== null && (
            <div className={`flex items-center gap-2 p-3 rounded-lg border ${daysRemaining120 <= 30 ? "border-destructive/50 bg-destructive/5" : daysRemaining120 <= 60 ? "border-amber-500/50 bg-amber-500/5" : "border-primary/30 bg-primary/5"}`}>
              <Clock className={`h-4 w-4 ${daysRemaining120 <= 30 ? "text-destructive" : daysRemaining120 <= 60 ? "text-amber-600" : "text-primary"}`} />
              <div>
                <span className={`text-sm font-bold ${daysRemaining120 <= 30 ? "text-destructive" : daysRemaining120 <= 60 ? "text-amber-600" : "text-primary"}`}>
                  120 dni: {daysRemaining120 > 0 ? `${daysRemaining120} dni pozostało` : `${Math.abs(daysRemaining120)} dni po terminie!`}
                </span>
                <p className="text-[10px] text-muted-foreground">Od wpływu zaliczki: {new Date(advanceReceivedAt).toLocaleDateString("pl-PL")}</p>
              </div>
              {daysRemaining120 <= 30 && <AlertTriangle className="h-4 w-4 text-destructive ml-auto" />}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section C: WOP-y */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Banknote className="h-4 w-4 text-primary" /> WOP-y
            </h3>
            <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={handleAddWop}>
              <Plus className="h-3 w-3" /> Dodaj WOP
            </Button>
          </div>

          {wops.length > 0 ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Nr</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Oczekiwany</TableHead>
                    <TableHead className="text-right">Wpłacony</TableHead>
                    <TableHead>Notatka</TableHead>
                    <TableHead>Złożony</TableHead>
                    <TableHead>Rozliczony</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {wops.map(wop => (
                    <TableRow key={wop.id}>
                      <TableCell className="font-medium">{wop.wop_no}</TableCell>
                      <TableCell>
                        <Select value={wop.status} onValueChange={v => handleUpdateWop(wop.id, { status: v })}>
                          <SelectTrigger className="h-7 text-[10px] w-24"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Object.entries(WOP_STATUS_LABELS).map(([k, v]) => (
                              <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          value={wop.own_contribution_expected ?? ""}
                          onChange={e => handleUpdateWop(wop.id, { own_contribution_expected: e.target.value ? parseFloat(e.target.value) : null })}
                          className="h-7 text-[10px] w-20 text-right"
                          placeholder="—"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          value={wop.own_contribution_paid ?? 0}
                          onChange={e => handleUpdateWop(wop.id, { own_contribution_paid: parseFloat(e.target.value) || 0 })}
                          className="h-7 text-[10px] w-20 text-right"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={wop.paid_note ?? ""}
                          onChange={e => handleUpdateWop(wop.id, { paid_note: e.target.value || null })}
                          className="h-7 text-[10px] w-28"
                          placeholder="notatka..."
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="date"
                          value={wop.submitted_at ? wop.submitted_at.slice(0, 10) : ""}
                          onChange={e => handleUpdateWop(wop.id, { submitted_at: e.target.value || null })}
                          className="h-7 text-[10px] w-28"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="date"
                          value={wop.settled_at ? wop.settled_at.slice(0, 10) : ""}
                          onChange={e => handleUpdateWop(wop.id, { settled_at: e.target.value || null })}
                          className="h-7 text-[10px] w-28"
                        />
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleDeleteWop(wop.id)}>
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {/* Summary */}
              <div className="flex items-center gap-4 text-xs p-2 bg-muted/50 rounded-lg">
                <span className="text-muted-foreground">Wkład własny:</span>
                <span>Oczekiwany: <strong>{wopExpectedSum.toLocaleString("pl-PL")} PLN</strong></span>
                <span>Wpłacony: <strong className={wopPaidSum >= wopExpectedSum && wopExpectedSum > 0 ? "text-green-600" : ""}>{wopPaidSum.toLocaleString("pl-PL")} PLN</strong></span>
                <span>Pozostało: <strong className={wopRemaining > 0 ? "text-amber-600" : "text-green-600"}>{wopRemaining.toLocaleString("pl-PL")} PLN</strong></span>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-4">Brak WOP-ów. Kliknij „Dodaj WOP" aby rozpocząć.</p>
          )}
        </CardContent>
      </Card>

      {/* Notatki */}
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Notatki dotacji</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="text-xs" placeholder="Notatki dotyczące sprawy dotacji..." />
      </div>

      <Button onClick={handleSave} disabled={saving} className="w-full gap-2">
        <Save className="h-4 w-4" /> {saving ? "Zapisuję..." : "Zapisz zmiany dotacji"}
      </Button>

      <Separator />

      {/* Section D: Actions */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant="default"
          className="gap-1.5"
          disabled={deal?.realization_enabled === true}
          onClick={() => setStartRealizacjaConfirm(true)}
        >
          <Play className="h-4 w-4" /> Start realizacji (montaż)
        </Button>
        {deal?.realization_enabled && (
          <Badge variant="outline" className="text-xs text-green-600 border-green-500/30">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Realizacja uruchomiona
          </Badge>
        )}
        {stage !== "ZAKONCZONE_DOTACJA" && (
          <Button
            variant="outline"
            className="gap-1.5 text-destructive hover:text-destructive"
            onClick={() => setCloseSubsidyConfirm(true)}
          >
            Zamknij dotację
          </Button>
        )}
        {stage === "ZAKONCZONE_DOTACJA" && (
          <Badge variant="default" className="text-xs bg-green-600">
            <CheckCircle2 className="h-3 w-3 mr-1" /> Dotacja zamknięta
          </Badge>
        )}
      </div>

      {/* Confirm dialogs */}
      <AlertDialog open={startRealizacjaConfirm} onOpenChange={setStartRealizacjaConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Start realizacji</AlertDialogTitle>
            <AlertDialogDescription>
              Czy na pewno chcesz uruchomić proces realizacji (montaż)? Transakcja pojawi się na tablicy Realizacja w etapie „Do realizacji". Dotacja będzie nadal aktywna.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <AlertDialogAction onClick={handleStartRealizacja}>
              <Play className="h-4 w-4 mr-1" /> Uruchom realizację
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={closeSubsidyConfirm} onOpenChange={setCloseSubsidyConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Zamknij dotację</AlertDialogTitle>
            <AlertDialogDescription>
              Czy na pewno chcesz zamknąć sprawę dotacji? Status zostanie ustawiony na „Zakończone". Dotację można ponownie otworzyć zmieniając etap ręcznie.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <AlertDialogAction onClick={handleCloseSubsidy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Zamknij dotację
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
