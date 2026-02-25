import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import ActivityQuickForm, { QuickActivityType } from "./ActivityQuickForm";
import { ACTIVITY_TYPE_MAP } from "@/utils/activityConfig";
import { isActionDisabled } from "@/utils/stageActionVisibility";

interface ActivityQuickButtonsProps {
  clientId?: string | null;
  dealId?: string | null;
  onCreated?: () => void;
  size?: "sm" | "default";
  /** Pipeline stage sort_order – used to grey-out unavailable actions */
  stageSortOrder?: number | null;
}

const BUTTONS: { type: QuickActivityType }[] = [
  { type: "call" },
  { type: "meeting" },
  { type: "email" },
  { type: "task" },
];

export default function ActivityQuickButtons({ clientId, dealId, onCreated, size = "sm", stageSortOrder }: ActivityQuickButtonsProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [activeType, setActiveType] = useState<QuickActivityType>("call");

  const openForm = (type: QuickActivityType) => {
    setActiveType(type);
    setFormOpen(true);
  };

  return (
    <>
      <div className="flex gap-1.5 flex-wrap">
        <TooltipProvider delayDuration={300}>
          {BUTTONS.map(b => {
            const cfg = ACTIVITY_TYPE_MAP[b.type];
            const Icon = cfg.icon;
            const disabled = isActionDisabled(stageSortOrder, b.type);

            const btn = (
              <Button
                key={b.type}
                variant="outline"
                size={size}
                className={`gap-1.5 text-xs ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
                onClick={() => !disabled && openForm(b.type)}
                disabled={disabled}
              >
                <Icon className="h-3.5 w-3.5" /> {cfg.label}
              </Button>
            );

            if (disabled) {
              return (
                <Tooltip key={b.type}>
                  <TooltipTrigger asChild>
                    <span tabIndex={0}>{btn}</span>
                  </TooltipTrigger>
                  <TooltipContent>Niedostępne na tym etapie</TooltipContent>
                </Tooltip>
              );
            }

            return btn;
          })}
        </TooltipProvider>
      </div>
      <ActivityQuickForm
        open={formOpen}
        onOpenChange={setFormOpen}
        activityType={activeType}
        clientId={clientId}
        dealId={dealId}
        onCreated={onCreated}
      />
    </>
  );
}
