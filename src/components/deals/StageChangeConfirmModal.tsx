import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ArrowRight, Wrench, Zap } from "lucide-react";
import { useState } from "react";

export type StageChangeMode = "correction" | "process";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fromStageName: string;
  toStageName: string;
  hasAutomations: boolean;
  onConfirm: (mode: StageChangeMode) => void;
}

export default function StageChangeConfirmModal({ open, onOpenChange, fromStageName, toStageName, hasAutomations, onConfirm }: Props) {
  const [selected, setSelected] = useState<StageChangeMode>("correction");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <ArrowRight className="h-4 w-4" /> Zmiana etapu
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {fromStageName} → <span className="font-semibold text-foreground">{toStageName}</span>
        </p>
        <p className="text-sm text-muted-foreground">Jak traktować tę zmianę?</p>
        <div className="space-y-2">
          <button
            onClick={() => setSelected("correction")}
            className={`w-full text-left p-3 rounded-lg border transition-colors ${selected === "correction" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
          >
            <div className="flex items-center gap-2 font-medium text-sm">
              <Wrench className="h-4 w-4 text-muted-foreground" />
              Korekta etapu
            </div>
            <p className="text-xs text-muted-foreground mt-1 ml-6">
              Bez automatyzacji — prosta zmiana etapu.
            </p>
          </button>
          <button
            onClick={() => setSelected("process")}
            className={`w-full text-left p-3 rounded-lg border transition-colors ${selected === "process" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
          >
            <div className="flex items-center gap-2 font-medium text-sm">
              <Zap className="h-4 w-4 text-yellow-500" />
              Przejście procesowe
            </div>
            <p className="text-xs text-muted-foreground mt-1 ml-6">
              {hasAutomations
                ? "Uruchomi automatyzacje przypisane do etapu docelowego."
                : "Ten etap nie ma automatyzacji — efekt identyczny z korektą."}
            </p>
          </button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Anuluj</Button>
          <Button onClick={() => { onConfirm(selected); onOpenChange(false); }}>
            Zapisz
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
