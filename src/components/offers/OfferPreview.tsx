import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, FileDown, Loader2 } from "lucide-react";
import { generateOfferPDF } from "@/utils/pdfGenerator";
import { toast } from "@/hooks/use-toast";

interface OfferItem {
  lp: number;
  name: string;
  description: string;
  unit: string;
  qty: number;
}

interface OptionalItem {
  name: string;
  description: string;
  unit: string;
  price: number;
}

interface OfferData {
  clientName: string;
  investmentAddress: string;
  advisorName: string;
  offerNumber: string;
  date: string;
  finalPrice: number | null;
  showPriceNet: boolean;
  includePrice: boolean;
  validityDays: number;
  items: OfferItem[];
  optionalItems: OptionalItem[];
  templateName: string;
  category: string;
  deviceType?: string;
  model?: string;
}

interface Props {
  data: OfferData;
  onBack: () => void;
}

export default function OfferPreview({ data, onBack }: Props) {
  const printRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <!DOCTYPE html>
      <html><head><title>Oferta ${data.offerNumber}</title>
      <style>
        @page { size: A4; margin: 15mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a1a1a; font-size: 11px; line-height: 1.5; }
        .header { background: linear-gradient(135deg, #1e3a5f 0%, #2c5282 100%); color: white; padding: 24px 32px; margin-bottom: 24px; border-radius: 0 0 12px 12px; }
        .header h1 { font-size: 22px; font-weight: 700; letter-spacing: 2px; }
        .header .subtitle { font-size: 11px; opacity: 0.85; margin-top: 4px; letter-spacing: 1px; }
        .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin-bottom: 20px; padding: 0 8px; }
        .meta-item { display: flex; gap: 8px; }
        .meta-label { font-weight: 600; color: #4a5568; min-width: 140px; }
        .meta-value { color: #1a1a1a; }
        table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 10px; }
        th { background: #2c5282; color: white; padding: 8px 10px; text-align: left; font-weight: 600; font-size: 9px; text-transform: uppercase; letter-spacing: 0.5px; }
        td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
        tr:nth-child(even) { background: #f7fafc; }
        .price-box { background: linear-gradient(135deg, #2c5282 0%, #1e3a5f 100%); color: white; padding: 16px 24px; border-radius: 8px; margin: 20px 0; display: flex; justify-content: space-between; align-items: center; }
        .price-label { font-size: 12px; font-weight: 600; }
        .price-value { font-size: 22px; font-weight: 700; }
        .optional-title { font-size: 13px; font-weight: 700; color: #2c5282; margin: 24px 0 8px; text-transform: uppercase; letter-spacing: 1px; }
        .optional-note { font-size: 9px; color: #a0aec0; margin-top: 8px; font-style: italic; }
        .footer { margin-top: 32px; padding-top: 16px; border-top: 2px solid #e2e8f0; text-align: center; color: #a0aec0; font-size: 9px; }
      </style></head><body>
      ${content.innerHTML}
      </body></html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); }, 500);
  };

  const handleGeneratePdf = async () => {
    setGenerating(true);
    try {
      const blob = await generateOfferPDF(data);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Oferta_${data.offerNumber.replace(/\//g, "-")}_${data.clientName.replace(/\s+/g, "_")}.pdf`;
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Button variant="ghost" className="gap-2" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Wróć do edycji
        </Button>
        <div className="flex gap-2">
          <Button onClick={handlePrint} variant="outline" className="gap-2">
            <Printer className="h-4 w-4" /> Drukuj (HTML)
          </Button>
          <Button onClick={handleGeneratePdf} disabled={generating} className="gap-2">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
            {generating ? "Generowanie..." : "Pobierz PDF (z szablonami)"}
          </Button>
        </div>
      </div>

      <div ref={printRef} className="bg-white rounded-lg shadow-lg overflow-hidden max-w-[800px] mx-auto">
        {/* Header */}
        <div style={{ background: "linear-gradient(135deg, #1e3a5f 0%, #2c5282 100%)", color: "white", padding: "24px 32px" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 700, letterSpacing: "2px" }}>
            KAMAN {data.category === "energy" ? "ENERGY" : "NEST"}
          </h1>
          <div style={{ fontSize: "11px", opacity: 0.85, marginTop: "4px", letterSpacing: "1px" }}>
            {data.templateName}
          </div>
        </div>

        <div style={{ padding: "24px 32px" }}>
          {/* Meta */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 24px", marginBottom: "20px" }}>
            {[
              ["Data oferty:", data.date],
              ["Nr oferty:", data.offerNumber],
              ["Oferta dla:", data.clientName],
              ["Ofertę sporządził:", data.advisorName],
              ["Adres inwestycji:", data.investmentAddress],
              ["Ważność oferty:", `${data.validityDays} dni`],
            ].map(([label, value], idx) => (
              <div key={idx} style={{ display: "flex", gap: "8px" }}>
                <span style={{ fontWeight: 600, color: "#4a5568", minWidth: "140px", fontSize: "11px" }}>{label}</span>
                <span style={{ fontSize: "11px" }}>{value}</span>
              </div>
            ))}
          </div>

          {/* Items table */}
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px" }}>
            <thead>
              <tr>
                <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "left", fontWeight: 600, fontSize: "9px", width: "30px" }}>Lp.</th>
                <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "left", fontWeight: 600, fontSize: "9px" }}>Nazwa towaru</th>
                <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "left", fontWeight: 600, fontSize: "9px" }}>Opis</th>
                <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "center", fontWeight: 600, fontSize: "9px", width: "40px" }}>J.m.</th>
                <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "center", fontWeight: 600, fontSize: "9px", width: "40px" }}>Ilość</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, idx) => (
                <tr key={idx} style={{ background: idx % 2 === 1 ? "#f7fafc" : "white" }}>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", fontWeight: 600 }}>{item.lp}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", fontWeight: 600 }}>{item.name}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", color: "#718096", fontSize: "9px" }}>{item.description}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "center" }}>{item.unit}</td>
                  <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "center" }}>{item.qty}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Price */}
          {data.includePrice && data.finalPrice && (
            <div style={{ background: "linear-gradient(135deg, #2c5282 0%, #1e3a5f 100%)", color: "white", padding: "16px 24px", borderRadius: "8px", margin: "20px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 600 }}>Cena końcowa:</span>
              <span style={{ fontSize: "22px", fontWeight: 700 }}>
                {data.finalPrice.toLocaleString("pl-PL")} PLN {data.showPriceNet ? "netto" : "brutto"}
              </span>
            </div>
          )}

          {/* Optional items */}
          {data.optionalItems.length > 0 && (
            <>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#2c5282", margin: "24px 0 8px", textTransform: "uppercase", letterSpacing: "1px" }}>
                Wyposażenie uzupełniające (opcjonalnie)
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "10px" }}>
                <thead>
                  <tr>
                    <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "left", fontWeight: 600, fontSize: "9px", width: "30px" }}>Lp.</th>
                    <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "left", fontWeight: 600, fontSize: "9px" }}>Nazwa towaru</th>
                    <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "left", fontWeight: 600, fontSize: "9px" }}>Opis</th>
                    <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "center", fontWeight: 600, fontSize: "9px", width: "40px" }}>J.m.</th>
                    <th style={{ background: "#2c5282", color: "white", padding: "8px 10px", textAlign: "right", fontWeight: 600, fontSize: "9px", width: "80px" }}>Cena</th>
                  </tr>
                </thead>
                <tbody>
                  {data.optionalItems.map((opt, idx) => (
                    <tr key={idx} style={{ background: idx % 2 === 1 ? "#f7fafc" : "white" }}>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", fontWeight: 600 }}>{idx + 1}</td>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", fontWeight: 600 }}>{opt.name}</td>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", color: "#718096", fontSize: "9px" }}>{opt.description}</td>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "center" }}>{opt.unit}</td>
                      <td style={{ padding: "7px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right", fontWeight: 600 }}>{opt.price.toLocaleString("pl-PL")} zł</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ fontSize: "9px", color: "#a0aec0", marginTop: "8px", fontStyle: "italic" }}>
                UWAGI: OPCJE DODATKOWE NIE SĄ WYMAGANE PRZEZ PRODUCENTÓW* DO PRACY INSTALACJI
              </div>
            </>
          )}

          {/* Footer */}
          <div style={{ marginTop: "32px", paddingTop: "16px", borderTop: "2px solid #e2e8f0", textAlign: "center", color: "#a0aec0", fontSize: "9px" }}>
            <div>KAMAN {data.category === "energy" ? "ENERGY" : "NEST"}</div>
            <div style={{ display: "flex", justifyContent: "center", gap: "24px", marginTop: "8px", color: "#4a5568", fontSize: "10px" }}>
              <span>WWW.KAMAN.EU</span>
              <span>BIURO@KAMAN.EU</span>
              <span>733 803 033</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
