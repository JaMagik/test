import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileCheck2, Search } from "lucide-react";

interface SignedDeal {
  id: string;
  title: string;
  contract_signed_at: string;
  value: number | null;
  client_name: string | null;
  pipeline_name: string | null;
  stage_name: string | null;
}

interface Props {
  onOpenDeal: (dealId: string) => void;
}

const PAGE_SIZE = 20;

export default function ContractsSignedKPI({ onOpenDeal }: Props) {
  const [allDeals, setAllDeals] = useState<SignedDeal[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [modalPage, setModalPage] = useState(0);

  const currentYear = new Date().getFullYear();
  const yearStart = `${currentYear}-01-01T00:00:00`;
  const yearEnd = `${currentYear}-12-31T23:59:59`;

  const load = async () => {
    const { data } = await supabase
      .from("deals")
      .select("id, title, contract_signed_at, value, clients(name), pipeline_id, pipeline_stage_id")
      .gte("contract_signed_at", yearStart)
      .lte("contract_signed_at", yearEnd)
      .not("contract_signed_at", "is", null)
      .order("contract_signed_at", { ascending: false });

    const rows = (data ?? []) as any[];
    if (rows.length === 0) { setAllDeals([]); return; }

    const pipelineIds = [...new Set(rows.map(r => r.pipeline_id).filter(Boolean))];
    const stageIds = [...new Set(rows.map(r => r.pipeline_stage_id).filter(Boolean))];

    const [pipRes, stgRes] = await Promise.all([
      pipelineIds.length > 0 ? supabase.from("pipelines").select("id, name").in("id", pipelineIds) : { data: [] },
      stageIds.length > 0 ? supabase.from("pipeline_stages").select("id, name").in("id", stageIds) : { data: [] },
    ]);

    const pipMap: Record<string, string> = {};
    (pipRes.data ?? []).forEach((p: any) => { pipMap[p.id] = p.name; });
    const stgMap: Record<string, string> = {};
    (stgRes.data ?? []).forEach((s: any) => { stgMap[s.id] = s.name; });

    setAllDeals(rows.map(r => ({
      id: r.id,
      title: r.title,
      contract_signed_at: r.contract_signed_at,
      value: r.value,
      client_name: r.clients?.name ?? null,
      pipeline_name: r.pipeline_id ? pipMap[r.pipeline_id] ?? null : null,
      stage_name: r.pipeline_stage_id ? stgMap[r.pipeline_stage_id] ?? null : null,
    })));
  };

  useEffect(() => { load(); }, []);

  const totalValue = allDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);

  const filteredDeals = modalSearch
    ? allDeals.filter(d => {
        const q = modalSearch.toLowerCase();
        return (d.client_name ?? "").toLowerCase().includes(q) || d.title.toLowerCase().includes(q);
      })
    : allDeals;

  const pagedDeals = filteredDeals.slice(0, (modalPage + 1) * PAGE_SIZE);
  const hasMore = pagedDeals.length < filteredDeals.length;

  return (
    <>
      <div className="flex items-center rounded-md border border-emerald-500/40">
        <Popover>
          <PopoverTrigger asChild>
            <button className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-emerald-600 hover:bg-emerald-500/10 rounded-md transition-colors">
              <FileCheck2 className="h-4 w-4" />
              Umowy {currentYear}
              <Badge variant="secondary" className="ml-0.5">{allDeals.length}</Badge>
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[560px] max-h-[420px] overflow-y-auto p-0" align="end">
            <div className="p-3 border-b bg-emerald-500/5">
              <h3 className="font-semibold text-sm flex items-center gap-1.5">
                <FileCheck2 className="h-4 w-4 text-emerald-600" /> Umowy podpisane — {currentYear}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {allDeals.length} umów · <span className="font-bold text-emerald-600">{totalValue.toLocaleString("pl-PL")} PLN</span>
              </p>
            </div>
            {allDeals.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">Brak podpisanych umów w tym roku</p>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data podpisania</TableHead>
                      <TableHead>Klient</TableHead>
                      <TableHead className="text-right">Kwota</TableHead>
                      <TableHead>Moduł</TableHead>
                      <TableHead>Etap</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {allDeals.slice(0, 5).map(deal => (
                      <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => onOpenDeal(deal.id)}>
                        <TableCell>{new Date(deal.contract_signed_at).toLocaleDateString("pl-PL")}</TableCell>
                        <TableCell className="font-medium">{deal.client_name ?? "—"}</TableCell>
                        <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{deal.pipeline_name ?? "—"}</TableCell>
                        <TableCell>
                          {deal.stage_name && <Badge variant="outline" className="text-[9px] px-1 py-0">{deal.stage_name}</Badge>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="p-2 border-t text-center">
                  <button
                    className="text-xs text-primary hover:underline font-medium"
                    onClick={() => { setModalOpen(true); setModalPage(0); setModalSearch(""); }}
                  >
                    Pokaż więcej{allDeals.length > 5 ? ` (${allDeals.length - 5} pozostałych)` : ""}
                  </button>
                </div>
              </>
            )}
          </PopoverContent>
        </Popover>
      </div>

      {/* Full modal */}
      <Dialog open={modalOpen} onOpenChange={(o) => { if (!o) { setModalOpen(false); setModalSearch(""); } }}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-emerald-600" /> Umowy podpisane — {currentYear}
            </DialogTitle>
          </DialogHeader>
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Szukaj po kliencie, tytule..."
              className="pl-9 h-9"
              value={modalSearch}
              onChange={e => { setModalSearch(e.target.value); setModalPage(0); }}
            />
          </div>
          <ScrollArea className="flex-1 -mx-6 px-6">
            <p className="text-xs text-muted-foreground mb-2">
              {filteredDeals.length} umów · {totalValue.toLocaleString("pl-PL")} PLN
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data podpisania</TableHead>
                  <TableHead>Klient</TableHead>
                  <TableHead>Tytuł</TableHead>
                  <TableHead className="text-right">Kwota</TableHead>
                  <TableHead>Moduł</TableHead>
                  <TableHead>Etap</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedDeals.map(deal => (
                  <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setModalOpen(false); onOpenDeal(deal.id); }}>
                    <TableCell>{new Date(deal.contract_signed_at).toLocaleDateString("pl-PL")}</TableCell>
                    <TableCell className="font-medium">{deal.client_name ?? "—"}</TableCell>
                    <TableCell>{deal.title}</TableCell>
                    <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{deal.pipeline_name ?? "—"}</TableCell>
                    <TableCell>
                      {deal.stage_name && <Badge variant="outline" className="text-[9px] px-1 py-0">{deal.stage_name}</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {hasMore && (
              <div className="py-3 text-center">
                <Button variant="outline" size="sm" onClick={() => setModalPage(p => p + 1)}>
                  Załaduj więcej
                </Button>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
}
