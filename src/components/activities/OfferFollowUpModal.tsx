/**
 * OfferFollowUpModal – shown after completing a "Przygotowanie oferty" task.
 * Proposes creating a follow-up (phone +7d 09:00 or email +3d 10:00).
 * Includes deduplication: updates existing follow-up instead of creating a duplicate.
 */
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Phone, Mail, SkipForward } from "lucide-react";
import { cn } from "@/lib/utils";

export type OfferFollowUpChoice = "phone" | "email" | "skip";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: (choice: OfferFollowUpChoice) => void;
}

const TILES = [
  {
    key: "phone" as const,
    label: "Telefon – follow-up po ofercie",
    sub: "+7 dni, 09:00",
    icon: Phone,
    color: "text-blue-600 border-blue-200 hover:bg-blue-50 dark:hover:bg-blue-950/30",
    defaultBg: "ring-2 ring-primary bg-primary/5 border-primary",
  },
  {
    key: "email" as const,
    label: "E-mail – follow-up po ofercie",
    sub: "+3 dni, 10:00",
    icon: Mail,
    color: "text-amber-600 border-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/30",
    defaultBg: "",
  },
  {
    key: "skip" as const,
    label: "Pomiń",
    sub: "Nie twórz follow-upu",
    icon: SkipForward,
    color: "text-muted-foreground border-border hover:bg-muted",
    defaultBg: "",
  },
];

export default function OfferFollowUpModal({ open, onOpenChange, onConfirm }: Props) {
  const [selected, setSelected] = useState<OfferFollowUpChoice>("phone");

  const handleClick = (key: OfferFollowUpChoice) => {
    setSelected(key);
    onConfirm(key);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">
            ✅ Zadanie wykonane: Przygotowanie oferty
          </DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">
          Chcesz od razu zaplanować follow-up do klienta?
        </p>

        <div className="grid gap-2 mt-2">
          {TILES.map((t) => {
            const Icon = t.icon;
            const isDefault = t.key === "phone";
            return (
              <button
                key={t.key}
                onClick={() => handleClick(t.key)}
                className={cn(
                  "flex items-center gap-3 p-4 rounded-lg border transition-all text-left",
                  isDefault ? t.defaultBg : t.color,
                )}
              >
                <Icon className={cn("h-6 w-6 shrink-0", isDefault ? "text-primary" : "")} />
                <div>
                  <span className="text-sm font-medium block">{t.label}</span>
                  <span className="text-xs text-muted-foreground">{t.sub}</span>
                </div>
                {isDefault && (
                  <span className="ml-auto text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                    domyślne
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
