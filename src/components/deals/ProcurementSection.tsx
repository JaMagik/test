import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Package, Plus, RefreshCw } from "lucide-react";
import { getStatusConfig } from "./ProcurementModal";
import ProcurementItemEditModal from "./ProcurementItemEditModal";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { syncProcurementItems } from "@/utils/procurementSync";

interface ProcurementItem {
  id: string;
  title: string;
  status: string;
  eta_date: string | null;
  supplier_note: string | null;
  source_offer_id: string | null;
  is_active: boolean;
}

interface ProcurementSectionProps {
  dealId: string;
  refreshKey?: number;
  onRefresh?: () => void;
  alwaysShow?: boolean;
}

export default function ProcurementSection({ dealId, refreshKey, onRefresh, alwaysShow }: ProcurementSectionProps) {
  const [items, setItems] = useState<ProcurementItem[]>([]);
  const [editItem, setEditItem] = useState<ProcurementItem | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [hasAcceptedOffers, setHasAcceptedOffers] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    const [{ data }, { data: offers }] = await Promise.all([
      supabase
        .from("procurement_items")
        .select("*")
        .eq("deal_id", dealId)
        .eq("is_active", true)
        .order("created_at", { ascending: true }),
      supabase
        .from("offers")
        .select("id")
        .eq("deal_id", dealId)
        .eq("status", "accepted"),
    ]);
    setItems((data as any) ?? []);
    setHasAcceptedOffers((offers ?? []).length > 0);
  };

  useEffect(() => { load(); }, [dealId, refreshKey]);

  const available = items.filter(i => i.status === "dostepne" || i.status === "nie_dotyczy").length;
  const total = items.length;

  const handleAddManual = async () => {
    if (!newTitle.trim()) return;
    await supabase.from("procurement_items").insert({
      deal_id: dealId,
      source_offer_id: null,
      title: newTitle.trim(),
      status: "do_zamowienia",
      is_active: true,
    } as any);
    setNewTitle("");
    setAddingNew(false);
    toast({ title: "Dodano pozycję towaru" });
    load();
    onRefresh?.();
  };

  const handleSyncFromOffers = async () => {
    setSyncing(true);
    await syncProcurementItems(dealId);
    await load();
    setSyncing(false);
    toast({ title: "Wygenerowano pozycje z zaakceptowanych ofert" });
    onRefresh?.();
  };

  // Don't render if no items and not alwaysShow
  if (!alwaysShow && items.length === 0) return null;

  return (
    <div className="rounded-lg border border-border p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
          <Package className="h-3.5 w-3.5" /> Towar / Zamówienia
        </div>
        <Badge
          variant="outline"
          className={`text-[10px] ${available === total && total > 0 ? "border-green-500 text-green-600" : "border-border text-muted-foreground"}`}
        >
          {available}/{total} dostępne
        </Badge>
      </div>

      {items.length === 0 ? (
        <div className="space-y-2 py-2">
          <p className="text-xs text-muted-foreground">Brak pozycji towaru.</p>
          <div className="flex items-center gap-2 flex-wrap">
            {hasAcceptedOffers && (
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={handleSyncFromOffers} disabled={syncing}>
                <RefreshCw className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`} /> Wygeneruj z zaakceptowanych ofert
              </Button>
            )}
            <button
              className="flex items-center gap-1 text-xs text-primary hover:underline"
              onClick={() => setAddingNew(true)}
            >
              <Plus className="h-3 w-3" /> Dodaj pozycję ręcznie
            </button>
          </div>
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pozycja</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>ETA</TableHead>
              <TableHead>Notatka</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(item => {
              const sc = getStatusConfig(item.status);
              return (
                <TableRow
                  key={item.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setEditItem(item)}
                >
                  <TableCell className="font-medium">
                    {item.title}
                    {item.source_offer_id && (
                      <Badge variant="outline" className="text-[8px] ml-1.5 py-0">z oferty</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium border ${sc.color}`}>
                      {sc.label}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {item.eta_date ? new Date(item.eta_date).toLocaleDateString("pl-PL") : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground truncate max-w-[120px]">
                    {item.supplier_note || "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {addingNew ? (
        <div className="flex items-end gap-2 border-t pt-2">
          <div className="flex-1">
            <Input
              className="h-8 text-xs"
              placeholder="Np. Panel PV 450W..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleAddManual(); }}
              autoFocus
            />
          </div>
          <Button size="sm" className="h-8 text-xs" onClick={handleAddManual} disabled={!newTitle.trim()}>
            <Plus className="h-3 w-3 mr-1" /> Dodaj
          </Button>
          <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => { setAddingNew(false); setNewTitle(""); }}>
            Anuluj
          </Button>
        </div>
      ) : (
        <button
          className="flex items-center gap-1 text-xs text-primary hover:underline"
          onClick={() => setAddingNew(true)}
        >
          <Plus className="h-3 w-3" /> Dodaj pozycję ręcznie
        </button>
      )}

      <ProcurementItemEditModal
        open={!!editItem}
        onClose={() => setEditItem(null)}
        item={editItem}
        onSaved={() => { load(); onRefresh?.(); }}
      />
    </div>
  );
}
