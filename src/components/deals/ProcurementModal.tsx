import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Package, Save, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const STATUS_OPTIONS = [
  { value: "do_zamowienia", label: "Do zamówienia", color: "text-amber-600 bg-amber-500/10 border-amber-500/30" },
  { value: "zamowione", label: "Zamówione", color: "text-blue-600 bg-blue-500/10 border-blue-500/30" },
  { value: "dostepne", label: "Dostępne", color: "text-green-600 bg-green-500/10 border-green-500/30" },
  { value: "nie_dotyczy", label: "Nie dotyczy", color: "text-muted-foreground bg-muted border-border" },
];

export function getStatusConfig(status: string) {
  return STATUS_OPTIONS.find(s => s.value === status) ?? STATUS_OPTIONS[0];
}

interface ProcurementItem {
  id: string;
  deal_id: string;
  source_offer_id: string | null;
  title: string;
  status: string;
  eta_date: string | null;
  supplier_note: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface ProcurementModalProps {
  open: boolean;
  onClose: () => void;
  dealId: string;
  onUpdated?: () => void;
}

export default function ProcurementModal({ open, onClose, dealId, onUpdated }: ProcurementModalProps) {
  const [items, setItems] = useState<ProcurementItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changes, setChanges] = useState<Record<string, Partial<ProcurementItem>>>({});
  const [newItemTitle, setNewItemTitle] = useState("");
  const [addingNew, setAddingNew] = useState(false);

  useEffect(() => {
    if (open && dealId) loadItems();
  }, [open, dealId]);

  const loadItems = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("procurement_items")
      .select("*")
      .eq("deal_id", dealId)
      .eq("is_active", true)
      .order("created_at", { ascending: true });
    setItems((data as any) ?? []);
    setChanges({});
    setLoading(false);
  };

  const updateField = (id: string, field: string, value: any) => {
    setChanges(prev => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  };

  const getItemValue = (item: ProcurementItem, field: keyof ProcurementItem) => {
    return changes[item.id]?.[field] !== undefined ? changes[item.id][field] : item[field];
  };

  const handleSave = async () => {
    setSaving(true);
    const entries = Object.entries(changes);
    for (const [id, updates] of entries) {
      await supabase.from("procurement_items").update(updates as any).eq("id", id);
    }
    setSaving(false);
    setChanges({});
    toast({ title: "Zapisano zmiany towaru" });
    await loadItems();
    onUpdated?.();
  };

  const handleAddManual = async () => {
    if (!newItemTitle.trim()) return;
    await supabase.from("procurement_items").insert({
      deal_id: dealId,
      source_offer_id: null,
      title: newItemTitle.trim(),
      status: "do_zamowienia",
      is_active: true,
    } as any);
    setNewItemTitle("");
    setAddingNew(false);
    toast({ title: "Dodano pozycję towaru" });
    await loadItems();
    onUpdated?.();
  };

  const hasChanges = Object.keys(changes).length > 0;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5 text-primary" />
            Towar — zamówienia
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Ładowanie...</div>
        ) : items.length === 0 && !addingNew ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Brak pozycji towaru. Dodaj ręcznie lub zaakceptuj ofertę.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map(item => {
              const statusCfg = getStatusConfig(getItemValue(item, "status") as string);
              return (
                <div key={item.id} className="border rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm flex-1 truncate">{item.title}</span>
                    {item.source_offer_id && (
                      <Badge variant="outline" className="text-[9px] shrink-0">z oferty</Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <Label className="text-[10px] text-muted-foreground">Status</Label>
                      <Select
                        value={getItemValue(item, "status") as string}
                        onValueChange={(v) => updateField(item.id, "status", v)}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map(opt => (
                            <SelectItem key={opt.value} value={opt.value} className="text-xs">
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-[10px] text-muted-foreground">ETA (data)</Label>
                      <Input
                        type="date"
                        className="h-8 text-xs"
                        value={(getItemValue(item, "eta_date") as string) ?? ""}
                        onChange={(e) => updateField(item.id, "eta_date", e.target.value || null)}
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] text-muted-foreground">Notatka dostawcy</Label>
                      <Input
                        className="h-8 text-xs"
                        placeholder="Opcjonalna notatka..."
                        value={(getItemValue(item, "supplier_note") as string) ?? ""}
                        onChange={(e) => updateField(item.id, "supplier_note", e.target.value || null)}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add manual item */}
        {addingNew ? (
          <div className="flex items-end gap-2 border-t pt-3">
            <div className="flex-1">
              <Label className="text-xs">Nazwa pozycji</Label>
              <Input
                className="h-8 text-xs"
                placeholder="Np. Panel PV 450W..."
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddManual(); }}
                autoFocus
              />
            </div>
            <Button size="sm" className="h-8" onClick={handleAddManual} disabled={!newItemTitle.trim()}>
              <Plus className="h-3 w-3 mr-1" /> Dodaj
            </Button>
            <Button size="sm" variant="ghost" className="h-8" onClick={() => { setAddingNew(false); setNewItemTitle(""); }}>
              Anuluj
            </Button>
          </div>
        ) : (
          <button
            className="flex items-center gap-1 text-xs text-primary hover:underline mt-1"
            onClick={() => setAddingNew(true)}
          >
            <Plus className="h-3 w-3" /> Dodaj pozycję ręcznie
          </button>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Zamknij</Button>
          {hasChanges && (
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4 mr-1" />
              {saving ? "Zapisuję..." : "Zapisz"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
