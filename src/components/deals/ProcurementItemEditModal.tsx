import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Save, Package } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

const STATUS_TILES = [
  { value: "do_zamowienia", label: "Do zamówienia", color: "border-amber-500 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20" },
  { value: "zamowione", label: "Zamówione", color: "border-blue-500 bg-blue-500/10 text-blue-700 hover:bg-blue-500/20" },
  { value: "dostepne", label: "Dostępne", color: "border-green-500 bg-green-500/10 text-green-700 hover:bg-green-500/20" },
  { value: "nie_dotyczy", label: "Nie dotyczy", color: "border-muted-foreground bg-muted text-muted-foreground hover:bg-muted/80" },
];

interface ProcurementItemEditModalProps {
  open: boolean;
  onClose: () => void;
  item: {
    id: string;
    title: string;
    status: string;
    eta_date: string | null;
    supplier_note: string | null;
  } | null;
  onSaved: () => void;
}

export default function ProcurementItemEditModal({ open, onClose, item, onSaved }: ProcurementItemEditModalProps) {
  const [status, setStatus] = useState("do_zamowienia");
  const [etaDate, setEtaDate] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (item) {
      setStatus(item.status);
      setEtaDate(item.eta_date ?? "");
      setNote(item.supplier_note ?? "");
    }
  }, [item]);

  const handleSave = async () => {
    if (!item) return;
    setSaving(true);
    await supabase.from("procurement_items").update({
      status,
      eta_date: etaDate || null,
      supplier_note: note || null,
    } as any).eq("id", item.id);
    setSaving(false);
    toast({ title: "Zaktualizowano pozycję towaru" });
    onSaved();
    onClose();
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4 text-primary" />
            {item.title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground mb-2 block">Status</Label>
            <div className="grid grid-cols-2 gap-2">
              {STATUS_TILES.map(tile => (
                <button
                  key={tile.value}
                  onClick={() => setStatus(tile.value)}
                  className={cn(
                    "rounded-lg border-2 py-3 px-3 text-sm font-medium transition-all text-center",
                    tile.color,
                    status === tile.value ? "ring-2 ring-primary ring-offset-2 scale-[1.02] shadow-sm" : "opacity-70"
                  )}
                >
                  {tile.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">ETA (data)</Label>
            <Input
              type="date"
              value={etaDate}
              onChange={(e) => setEtaDate(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Notatka dostawcy</Label>
            <Input
              placeholder="Opcjonalna notatka..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Anuluj</Button>
          <Button onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-1" />
            {saving ? "Zapisuję..." : "Zapisz"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
