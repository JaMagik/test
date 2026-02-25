import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileText, Search, Plus, MoreVertical, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import OfferViewDialog from "@/components/offers/OfferViewDialog";

const STATUS_LABELS: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "Robocza", variant: "secondary" },
  sent: { label: "Wysłana", variant: "default" },
  accepted: { label: "Zaakceptowana", variant: "default" },
  rejected: { label: "Odrzucona", variant: "destructive" },
  archived: { label: "Archiwalna", variant: "outline" },
};

const MONTHS = [
  { value: "all", label: "Wszystkie" },
  { value: "01", label: "Styczeń" }, { value: "02", label: "Luty" }, { value: "03", label: "Marzec" },
  { value: "04", label: "Kwiecień" }, { value: "05", label: "Maj" }, { value: "06", label: "Czerwiec" },
  { value: "07", label: "Lipiec" }, { value: "08", label: "Sierpień" }, { value: "09", label: "Wrzesień" },
  { value: "10", label: "Październik" }, { value: "11", label: "Listopad" }, { value: "12", label: "Grudzień" },
];

export default function Offers() {
  const navigate = useNavigate();
  const [offers, setOffers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [selectedOffer, setSelectedOffer] = useState<any>(null);

  const load = async () => {
    let query = supabase.from("offers").select("*, deals(title, clients(name))").order("created_at", { ascending: false });
    if (search) query = query.ilike("title", `%${search}%`);
    if (statusFilter !== "all") query = query.eq("status", statusFilter);
    const { data } = await query;
    let filtered = data ?? [];
    if (monthFilter !== "all") {
      filtered = filtered.filter(o => {
        const m = new Date(o.created_at).getMonth() + 1;
        return m.toString().padStart(2, "0") === monthFilter;
      });
    }
    setOffers(filtered);
  };

  useEffect(() => { load(); }, [search, statusFilter, monthFilter]);

  const currentMonthLabel = monthFilter === "all" ? "Wszystkie" : MONTHS.find(m => m.value === monthFilter)?.label;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Oferty</h1>
        <div className="flex items-center gap-2">
          <Button className="gap-2 bg-primary hover:bg-primary/90 rounded-full px-6" onClick={() => navigate("/offers/generator")}>
            <Plus className="h-4 w-4" /> Generator ofert
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon"><MoreVertical className="h-4 w-4" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>Eksportuj</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative max-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Wyszukaj..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
        </div>
        <div className="flex items-center gap-1.5 text-sm">
          <span className="text-muted-foreground">Okres:</span>
          <Select value={monthFilter} onValueChange={setMonthFilter}>
            <SelectTrigger className="h-8 w-auto min-w-[110px] border-0 font-medium text-primary">
              <SelectValue>{currentMonthLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {MONTHS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-1.5 text-sm">
          <span className="text-muted-foreground">Status:</span>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-auto min-w-[110px] border-0 font-medium">
              <SelectValue>{statusFilter === "all" ? "Wszystkie" : STATUS_LABELS[statusFilter]?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Wszystkie</SelectItem>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="border-border/50">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Numer</TableHead>
                <TableHead>Data wystawienia</TableHead>
                <TableHead>Nabywca</TableHead>
                <TableHead className="text-right">Netto</TableHead>
                <TableHead className="text-right">Brutto</TableHead>
                <TableHead>Waluta</TableHead>
                <TableHead>Opis</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-8"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {offers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-6 text-muted-foreground">
                    <FileText className="mx-auto mb-1 h-6 w-6" />
                    Brak ofert. Oferty tworzy się z poziomu karty szansy sprzedaży.
                  </TableCell>
                </TableRow>
              ) : offers.map(o => {
                const statusInfo = STATUS_LABELS[o.status] ?? { label: o.status, variant: "secondary" as const };
                return (
                  <TableRow key={o.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedOffer(o)}>
                    <TableCell className="font-medium">OFR-{o.version}</TableCell>
                    <TableCell>{new Date(o.created_at).toLocaleDateString("pl-PL")}</TableCell>
                    <TableCell>{o.deals?.clients?.name ?? "—"}</TableCell>
                    <TableCell className="text-right">{o.total_net ? `${Number(o.total_net).toLocaleString("pl-PL")}` : "—"}</TableCell>
                    <TableCell className="text-right">{o.total_gross ? `${Number(o.total_gross).toLocaleString("pl-PL")}` : "—"}</TableCell>
                    <TableCell>PLN</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">{o.title}</TableCell>
                    <TableCell><Badge variant={statusInfo.variant} className="text-[10px] px-1.5 py-0">{statusInfo.label}</Badge></TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => { e.stopPropagation(); setSelectedOffer(o); }}>
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <OfferViewDialog
        offer={selectedOffer}
        open={!!selectedOffer}
        onOpenChange={(open) => { if (!open) setSelectedOffer(null); }}
      />
    </div>
  );
}
