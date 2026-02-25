/**
 * ContractSignedModal – confirmation modal for signing a contract.
 * Validates accepted offers and contract PDF, collects install plan, then triggers transition to Realizacja.
 */
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FileCheckIcon, AlertTriangle, CheckCircle2, Loader2, Wrench } from "lucide-react";
import { PRIORITY_OPTIONS, type PriorityValue } from "@/utils/priorityConfig";

const INSTALL_WINDOW_OPTIONS = [
  { value: "ASAP_30", label: "Jak najszybciej (do 30 dni)" },
  { value: "IN_60_DAYS", label: "W ciągu 60 dni" },
  { value: "IN_90_DAYS", label: "W ciągu 90 dni" },
  { value: "SPRING", label: "Wiosna" },
  { value: "SUMMER", label: "Lato" },
  { value: "AUTUMN", label: "Jesień" },
  { value: "WINTER", label: "Zima" },
  { value: "DATE_RANGE", label: "Zakres dat…" },
] as const;

export const INSTALL_WINDOW_LABELS: Record<string, string> = Object.fromEntries(
  INSTALL_WINDOW_OPTIONS.map(o => [o.value, o.label])
);

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  dealId: string;
  onConfirmed: (installData: InstallPlanData) => void;
}

export interface InstallPlanData {
  planned_install_window: string | null;
  planned_install_from: string | null;
  planned_install_to: string | null;
  realization_priority: PriorityValue;
  planned_install_note: string | null;
}

interface OfferInfo {
  id: string;
  title: string;
  total_net: number | null;
  status: string;
}

export default function ContractSignedModal({ open, onOpenChange, dealId, onConfirmed }: Props) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [acceptedOffers, setAcceptedOffers] = useState<OfferInfo[]>([]);
  const [hasContractPdf, setHasContractPdf] = useState(false);

  // Install plan fields
  const [installWindow, setInstallWindow] = useState<string>("");
  const [installFrom, setInstallFrom] = useState("");
  const [installTo, setInstallTo] = useState("");
  const [realizationPriority, setRealizationPriority] = useState<PriorityValue>("medium");
  const [installNote, setInstallNote] = useState("");

  useEffect(() => {
    if (!open || !dealId) return;
    setLoading(true);
    // Reset fields
    setInstallWindow("");
    setInstallFrom("");
    setInstallTo("");
    setRealizationPriority("medium");
    setInstallNote("");

    Promise.all([
      supabase.from("offers").select("id, title, total_net, status").eq("deal_id", dealId).eq("status", "accepted"),
      supabase.from("files").select("id, category, name").eq("deal_id", dealId),
    ]).then(([offersRes, filesRes]) => {
      setAcceptedOffers((offersRes.data as OfferInfo[]) ?? []);
      const files = filesRes.data ?? [];
      const found = files.some((f: any) =>
        f.category === "contracts" ||
        f.category?.toLowerCase().includes("umow") ||
        f.name?.toLowerCase().includes("umowa") ||
        f.category === "Umowy"
      );
      setHasContractPdf(found);
      setLoading(false);
    });
  }, [open, dealId]);

  const totalNet = acceptedOffers.reduce((s, o) => s + (o.total_net ?? 0), 0);
  const canConfirm = acceptedOffers.length > 0 && hasContractPdf;

  const handleConfirm = async () => {
    setSubmitting(true);
    onConfirmed({
      planned_install_window: installWindow || null,
      planned_install_from: installWindow === "DATE_RANGE" && installFrom ? installFrom : null,
      planned_install_to: installWindow === "DATE_RANGE" && installTo ? installTo : null,
      realization_priority: realizationPriority,
      planned_install_note: installNote.trim() || null,
    });
    setSubmitting(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileCheckIcon className="h-4 w-4 text-primary" />
            Umowa podpisana
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Accepted offers summary */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Zaakceptowane oferty</p>
              {acceptedOffers.length > 0 ? (
                <div className="space-y-1">
                  {acceptedOffers.map(o => (
                    <div key={o.id} className="flex items-center justify-between text-sm px-2 py-1 bg-muted/50 rounded">
                      <span className="truncate">{o.title}</span>
                      <span className="font-medium text-primary whitespace-nowrap ml-2">
                        {(o.total_net ?? 0).toLocaleString("pl-PL")} PLN
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm font-medium pt-1 border-t border-border">
                    <span>Suma netto</span>
                    <span className="text-primary">{totalNet.toLocaleString("pl-PL")} PLN</span>
                  </div>
                </div>
              ) : (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Brak zaakceptowanych ofert — zaakceptuj ofertę w zakładce Oferty.
                  </AlertDescription>
                </Alert>
              )}
            </div>

            {/* Contract PDF check */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Umowa PDF</p>
              {hasContractPdf ? (
                <div className="flex items-center gap-2 text-sm text-success">
                  <CheckCircle2 className="h-4 w-4" />
                  Umowa dodana w załącznikach
                </div>
              ) : (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">
                    Brak umowy PDF — dodaj umowę w Załącznikach (kategoria: Umowy).
                  </AlertDescription>
                </Alert>
              )}
            </div>

            {/* Install plan section */}
            <div className="space-y-3 rounded-lg border border-border p-3 bg-muted/30">
              <p className="text-sm font-medium flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-primary" />
                Plan montażu
              </p>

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
                <Select value={realizationPriority} onValueChange={v => setRealizationPriority(v as PriorityValue)}>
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
                  value={installNote}
                  onChange={e => setInstallNote(e.target.value)}
                  className="min-h-[50px] text-xs resize-none"
                  placeholder="np. Klient preferuje weekendy…"
                />
              </div>
            </div>

            {canConfirm && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs text-muted-foreground">
                Po zatwierdzeniu transakcja zostanie oznaczona jako <strong>Wygrana</strong> i przeniesiona do pipeline <strong>Realizacja</strong> (etap „Do realizacji").
                Automatycznie zostaną utworzone zadania startowe.
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button
            disabled={!canConfirm || submitting}
            onClick={handleConfirm}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <FileCheckIcon className="h-4 w-4 mr-1" />}
            Potwierdź podpisanie
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
