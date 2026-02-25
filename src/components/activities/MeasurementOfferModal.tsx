/**
 * MeasurementOfferModal – shown after "Pomiar dodatkowy" meeting outcome "held".
 * Asks if user wants to create an offer prep task.
 */
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ClipboardCheck } from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: (createOffer: boolean) => void;
}

export default function MeasurementOfferModal({ open, onClose, onConfirm }: Props) {
  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <ClipboardCheck className="h-4 w-4 text-primary" />
            Pomiar dodatkowy zakończony
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Czy po tym pomiarze trzeba przygotować/uzupełnić ofertę?
        </p>
        <div className="flex gap-2 pt-2">
          <Button className="flex-1" onClick={() => onConfirm(true)}>
            Tak
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => onConfirm(false)}>
            Nie
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
