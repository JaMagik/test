import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { FileDown, Loader2, Printer } from "lucide-react";
import { generateOfferPDF } from "@/utils/pdfGenerator";
import { toast } from "@/hooks/use-toast";

interface OfferViewDialogProps {
  offer: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUS_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Robocza", variant: "secondary" },
  sent: { label: "Wysłana", variant: "default" },
  accepted: { label: "Zaakceptowana", variant: "default" },
  rejected: { label: "Odrzucona", variant: "destructive" },
  archived: { label: "Archiwalna", variant: "outline" },
};

export default function OfferViewDialog({ offer, open, onOpenChange }: OfferViewDialogProps) {
  const [generating, setGenerating] = useState(false);

  if (!offer) return null;

  const items = Array.isArray(offer.items) ? offer.items : [];
  const optionalIndices: number[] = Array.isArray(offer.optional_items_selected) ? offer.optional_items_selected : [];
  const deviceConfig = typeof offer.device_config === "object" && offer.device_config ? offer.device_config : {};
  const statusInfo = STATUS_LABELS[offer.status] ?? { label: offer.status, variant: "secondary" as const };

  const getOfferData = () => ({
    clientName: offer.client_name ?? "",
    investmentAddress: offer.investment_address ?? "",
    advisorName: offer.advisor_name ?? "",
    offerNumber: offer.offer_number ?? `OFR-${offer.version}`,
    date: new Date(offer.created_at).toLocaleDateString("pl-PL"),
    finalPrice: offer.show_price_net ? offer.total_net : offer.total_gross,
    showPriceNet: offer.show_price_net ?? false,
    includePrice: offer.include_price ?? true,
    validityDays: offer.validity_days ?? 14,
    items: items.map((item: any, idx: number) => ({
      lp: item.lp ?? idx + 1,
      name: item.name ?? "",
      description: item.description ?? "",
      unit: item.unit ?? "szt.",
      qty: item.qty ?? 1,
    })),
    optionalItems: [] as any[], // Optional items are stored by index, we don't have template data here
    templateName: offer.title ?? "",
    category: "energy",
    deviceType: (deviceConfig as any)?.model ? offer.title : undefined,
    model: (deviceConfig as any)?.model,
  });

  const handleGeneratePdf = async () => {
    setGenerating(true);
    try {
      const data = getOfferData();
      const blob = await generateOfferPDF(data);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Oferta_${(offer.offer_number ?? "OFR").replace(/\//g, "-")}_${(offer.client_name ?? "klient").replace(/\s+/g, "_")}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast({ title: "PDF wygenerowany", description: "Plik został pobrany." });
      } else {
        toast({ title: "Błąd", description: "Nie udało się wygenerować PDF.", variant: "destructive" });
      }
    } catch (e) {
      console.error("PDF generation error:", e);
      toast({ title: "Błąd", description: "Wystąpił błąd podczas generowania PDF.", variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const handlePrint = () => {
    const data = getOfferData();
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    const itemsHtml = data.items.map((item, idx) => `
      <tr style="background: ${idx % 2 === 1 ? '#f7fafc' : 'white'}">
        <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-weight: 600">${item.lp}</td>
        <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; font-weight: 600">${item.name}</td>
        <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; color: #718096; font-size: 9px">${item.description}</td>
        <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; text-align: center">${item.unit}</td>
        <td style="padding: 7px 10px; border-bottom: 1px solid #e2e8f0; text-align: center">${item.qty}</td>
      </tr>
    `).join("");

    const priceHtml = data.includePrice && data.finalPrice ? `
      <div style="background: linear-gradient(135deg, #2c5282 0%, #1e3a5f 100%); color: white; padding: 16px 24px; border-radius: 8px; margin: 20px 0; display: flex; justify-content: space-between; align-items: center;">
        <span style="font-size: 12px; font-weight: 600">Cena końcowa:</span>
        <span style="font-size: 22px; font-weight: 700">${data.finalPrice.toLocaleString("pl-PL")} PLN ${data.showPriceNet ? "netto" : "brutto"}</span>
      </div>
    ` : "";

    printWindow.document.write(`
      <!DOCTYPE html>
      <html><head><title>Oferta ${data.offerNumber}</title>
      <style>
        @page { size: A4; margin: 15mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a1a; font-size: 11px; line-height: 1.5; }
      </style></head><body>
      <div style="background: linear-gradient(135deg, #1e3a5f 0%, #2c5282 100%); color: white; padding: 24px 32px; border-radius: 0 0 12px 12px;">
        <h1 style="font-size: 22px; font-weight: 700; letter-spacing: 2px">KAMAN</h1>
        <div style="font-size: 11px; opacity: 0.85; margin-top: 4px">${data.templateName}</div>
      </div>
      <div style="padding: 24px 32px">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin-bottom: 20px">
          <div><span style="font-weight: 600; color: #4a5568; font-size: 11px">Data oferty:</span> <span style="font-size: 11px">${data.date}</span></div>
          <div><span style="font-weight: 600; color: #4a5568; font-size: 11px">Nr oferty:</span> <span style="font-size: 11px">${data.offerNumber}</span></div>
          <div><span style="font-weight: 600; color: #4a5568; font-size: 11px">Oferta dla:</span> <span style="font-size: 11px">${data.clientName}</span></div>
          <div><span style="font-weight: 600; color: #4a5568; font-size: 11px">Ofertę sporządził:</span> <span style="font-size: 11px">${data.advisorName}</span></div>
          <div><span style="font-weight: 600; color: #4a5568; font-size: 11px">Adres inwestycji:</span> <span style="font-size: 11px">${data.investmentAddress}</span></div>
          <div><span style="font-weight: 600; color: #4a5568; font-size: 11px">Ważność oferty:</span> <span style="font-size: 11px">${data.validityDays} dni</span></div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 10px">
          <thead><tr>
            <th style="background: #2c5282; color: white; padding: 8px 10px; text-align: left; font-size: 9px; width: 30px">Lp.</th>
            <th style="background: #2c5282; color: white; padding: 8px 10px; text-align: left; font-size: 9px">Nazwa towaru</th>
            <th style="background: #2c5282; color: white; padding: 8px 10px; text-align: left; font-size: 9px">Opis</th>
            <th style="background: #2c5282; color: white; padding: 8px 10px; text-align: center; font-size: 9px; width: 40px">J.m.</th>
            <th style="background: #2c5282; color: white; padding: 8px 10px; text-align: center; font-size: 9px; width: 40px">Ilość</th>
          </tr></thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        ${priceHtml}
      </div>
      </body></html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between gap-4">
            <DialogTitle className="text-lg font-bold">
              Podgląd oferty: {offer.offer_number ?? `OFR-${offer.version}`}
            </DialogTitle>
            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
          </div>
        </DialogHeader>

        {/* Meta info */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
          <div className="flex gap-2">
            <span className="text-muted-foreground font-medium min-w-[140px]">Data wystawienia:</span>
            <span>{new Date(offer.created_at).toLocaleDateString("pl-PL")}</span>
          </div>
          <div className="flex gap-2">
            <span className="text-muted-foreground font-medium min-w-[140px]">Nr oferty:</span>
            <span>{offer.offer_number ?? `OFR-${offer.version}`}</span>
          </div>
          <div className="flex gap-2">
            <span className="text-muted-foreground font-medium min-w-[140px]">Klient:</span>
            <span>{offer.client_name ?? offer.deals?.clients?.name ?? "—"}</span>
          </div>
          <div className="flex gap-2">
            <span className="text-muted-foreground font-medium min-w-[140px]">Doradca:</span>
            <span>{offer.advisor_name ?? "—"}</span>
          </div>
          <div className="flex gap-2">
            <span className="text-muted-foreground font-medium min-w-[140px]">Adres inwestycji:</span>
            <span>{offer.investment_address ?? "—"}</span>
          </div>
          <div className="flex gap-2">
            <span className="text-muted-foreground font-medium min-w-[140px]">Ważność:</span>
            <span>{offer.validity_days ?? 14} dni</span>
          </div>
          {offer.total_net && (
            <div className="flex gap-2">
              <span className="text-muted-foreground font-medium min-w-[140px]">Cena netto:</span>
              <span className="font-semibold">{Number(offer.total_net).toLocaleString("pl-PL")} PLN</span>
            </div>
          )}
          {offer.total_gross && (
            <div className="flex gap-2">
              <span className="text-muted-foreground font-medium min-w-[140px]">Cena brutto:</span>
              <span className="font-semibold">{Number(offer.total_gross).toLocaleString("pl-PL")} PLN</span>
            </div>
          )}
          {(deviceConfig as any)?.model && (
            <div className="flex gap-2">
              <span className="text-muted-foreground font-medium min-w-[140px]">Model urządzenia:</span>
              <span>{(deviceConfig as any).model}</span>
            </div>
          )}
          {(deviceConfig as any)?.vatRate && (
            <div className="flex gap-2">
              <span className="text-muted-foreground font-medium min-w-[140px]">Stawka VAT:</span>
              <span>{(deviceConfig as any).vatRate}%</span>
            </div>
          )}
        </div>

        <Separator />

        {/* Items table */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Pozycje oferty ({items.length})</h3>
          {items.length > 0 ? (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-primary text-primary-foreground">
                    <th className="px-3 py-2 text-left text-xs font-semibold w-[40px]">Lp.</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold">Nazwa</th>
                    <th className="px-3 py-2 text-left text-xs font-semibold">Opis</th>
                    <th className="px-3 py-2 text-center text-xs font-semibold w-[50px]">J.m.</th>
                    <th className="px-3 py-2 text-center text-xs font-semibold w-[50px]">Ilość</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item: any, idx: number) => (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                      <td className="px-3 py-2 font-medium">{item.lp ?? idx + 1}</td>
                      <td className="px-3 py-2 font-medium">{item.name}</td>
                      <td className="px-3 py-2 text-muted-foreground text-xs">{item.description}</td>
                      <td className="px-3 py-2 text-center">{item.unit}</td>
                      <td className="px-3 py-2 text-center">{item.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">Brak pozycji w ofercie.</p>
          )}
        </div>

        <Separator />

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button variant="outline" className="gap-2" onClick={handlePrint}>
            <Printer className="h-4 w-4" /> Drukuj
          </Button>
          <Button className="gap-2" onClick={handleGeneratePdf} disabled={generating}>
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            {generating ? "Generowanie..." : "Pobierz PDF"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
