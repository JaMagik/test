import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { logDealEvent } from "@/utils/dealEventLogger";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Trash2, Paperclip, Download } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  dealId: string;
  clientId?: string;
}

const TYPE_LABELS: Record<string, string> = {
  advance: "Zaliczkowa", partial: "Częściowa", final: "Końcowa",
};
const STATUS_LABELS: Record<string, string> = {
  draft: "Szkic", issued: "Wystawiona", paid: "Opłacona", overdue: "Zaległa", cancelled: "Anulowana",
};

export default function DealInvoicesTab({ dealId, clientId }: Props) {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [invoiceType, setInvoiceType] = useState("advance");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState("");
  const [netAmount, setNetAmount] = useState("");
  const [vatRate, setVatRate] = useState("23");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => { load(); }, [dealId]);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("invoices").select("*").eq("deal_id", dealId).order("created_at", { ascending: false });
    setInvoices(data ?? []);
    setLoading(false);
  };

  const uploadFile = async (invoiceId: string, file: File) => {
    const ext = file.name.split(".").pop();
    const path = `invoices/${dealId}/${invoiceId}.${ext}`;
    const { error: uploadErr } = await supabase.storage.from("crm-files").upload(path, file, { upsert: true });
    if (uploadErr) throw uploadErr;

    // Save as file record linked to deal
    await supabase.from("files").insert({
      name: file.name,
      storage_path: path,
      category: "invoices",
      deal_id: dealId,
      client_id: clientId || null,
      uploaded_by: user?.id,
      mime_type: file.type,
      size_bytes: file.size,
    });
  };

  const handleCreate = async () => {
    const net = parseFloat(netAmount) || 0;
    const vat = parseFloat(vatRate) || 23;
    const gross = net * (1 + vat / 100);
    const { data: inserted, error } = await supabase.from("invoices").insert({
      deal_id: dealId,
      client_id: clientId || null,
      invoice_type: invoiceType,
      invoice_number: invoiceNumber || null,
      issue_date: issueDate,
      due_date: dueDate || null,
      net_amount: net,
      vat_rate: vat,
      gross_amount: gross,
      created_by: user?.id,
    }).select("id").single();

    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
      return;
    }

    if (selectedFile && inserted) {
      try {
        await uploadFile(inserted.id, selectedFile);
      } catch (e: any) {
        toast({ title: "Faktura dodana, ale błąd uploadu pliku", description: e.message, variant: "destructive" });
      }
    }

    await logDealEvent({ dealId, clientId, eventType: "invoice_added", description: `${TYPE_LABELS[invoiceType]} ${invoiceNumber || ""}`.trim(), userId: user?.id });
    toast({ title: "Faktura dodana" });
    setDialogOpen(false);
    resetForm();
    load();
  };

  const resetForm = () => {
    setInvoiceType("advance");
    setInvoiceNumber("");
    setIssueDate(new Date().toISOString().split("T")[0]);
    setDueDate("");
    setNetAmount("");
    setVatRate("23");
    setSelectedFile(null);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("invoices").delete().eq("id", id);
    toast({ title: "Faktura usunięta" });
    load();
  };

  const handleStatusChange = async (id: string, newStatus: string) => {
    await supabase.from("invoices").update({ status: newStatus }).eq("id", id);
    load();
  };

  const handleFileUploadForExisting = async (invoiceId: string) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".pdf,.jpg,.png,.jpeg";
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        await uploadFile(invoiceId, file);
        toast({ title: "Plik dołączony do faktury" });
      } catch (err: any) {
        toast({ title: "Błąd", description: err.message, variant: "destructive" });
      }
    };
    input.click();
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie...</p>;

  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">Faktury ({invoices.length})</h4>
        <Button size="sm" onClick={() => setDialogOpen(true)} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Dodaj fakturę
        </Button>
      </div>

      {invoices.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-8">Brak faktur</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Typ</TableHead>
              <TableHead>Nr</TableHead>
              <TableHead>Data</TableHead>
              <TableHead className="text-right">Netto</TableHead>
              <TableHead className="text-right">Brutto</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-20"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map(inv => (
              <TableRow key={inv.id}>
                <TableCell className="text-xs">{TYPE_LABELS[inv.invoice_type] ?? inv.invoice_type}</TableCell>
                <TableCell className="text-xs font-medium">{inv.invoice_number ?? "—"}</TableCell>
                <TableCell className="text-xs">{new Date(inv.issue_date).toLocaleDateString("pl-PL")}</TableCell>
                <TableCell className="text-xs text-right">{Number(inv.net_amount).toLocaleString("pl-PL")} PLN</TableCell>
                <TableCell className="text-xs text-right font-medium">{Number(inv.gross_amount).toLocaleString("pl-PL")} PLN</TableCell>
                <TableCell>
                  <Select value={inv.status} onValueChange={v => handleStatusChange(inv.id, v)}>
                    <SelectTrigger className="h-7 text-[10px] w-24">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(STATUS_LABELS).map(([k, v]) => (
                        <SelectItem key={k} value={k} className="text-xs">{v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <div className="flex gap-0.5">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleFileUploadForExisting(inv.id)} title="Dołącz plik">
                      <Paperclip className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(inv.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nowa faktura</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Typ</Label>
                <Select value={invoiceType} onValueChange={setInvoiceType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(TYPE_LABELS).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nr faktury</Label>
                <Input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="FV/2026/..." />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Data wystawienia</Label>
                <Input type="date" value={issueDate} onChange={e => setIssueDate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Termin płatności</Label>
                <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Kwota netto</Label>
                <Input type="number" value={netAmount} onChange={e => setNetAmount(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">VAT %</Label>
                <Select value={vatRate} onValueChange={setVatRate}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0%</SelectItem>
                    <SelectItem value="8">8%</SelectItem>
                    <SelectItem value="23">23%</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Plik faktury (opcjonalny)</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  {selectedFile ? selectedFile.name : "Wybierz plik"}
                </Button>
                {selectedFile && (
                  <Button variant="ghost" size="sm" onClick={() => setSelectedFile(null)} className="text-xs text-destructive">
                    Usuń
                  </Button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.jpg,.png,.jpeg"
                className="hidden"
                onChange={e => setSelectedFile(e.target.files?.[0] ?? null)}
              />
            </div>
            <Button onClick={handleCreate} className="w-full">Dodaj fakturę</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
