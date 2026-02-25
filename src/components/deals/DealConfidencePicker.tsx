import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { useAuth } from "@/contexts/AuthContext";

export type DealConfidence = "VERY_LOW" | "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH";

export const CONFIDENCE_CONFIG: Record<DealConfidence, { emoji: string; label: string; color: string }> = {
  VERY_LOW:  { emoji: "😟", label: "Bardzo słabo", color: "text-destructive" },
  LOW:       { emoji: "😕", label: "Słabo",        color: "text-amber-600" },
  MEDIUM:    { emoji: "😐", label: "Średnio",      color: "text-muted-foreground" },
  HIGH:      { emoji: "🙂", label: "Dobrze",       color: "text-primary" },
  VERY_HIGH: { emoji: "😄", label: "Bardzo dobrze", color: "text-success" },
};

const LEVELS: DealConfidence[] = ["VERY_LOW", "LOW", "MEDIUM", "HIGH", "VERY_HIGH"];

interface Props {
  dealId: string;
  clientId?: string | null;
  value: DealConfidence;
  onChange: (v: DealConfidence) => void;
}

export default function DealConfidencePicker({ dealId, clientId, value, onChange }: Props) {
  const { user } = useAuth();

  const handleSelect = async (level: DealConfidence) => {
    if (level === value) return;
    const old = value;
    onChange(level);
    await supabase.from("deals").update({ deal_confidence: level } as any).eq("id", dealId);
    await logTimelineEvent({
      eventType: "deal_updated" as any,
      title: `Szanse (negocjacje): ${CONFIDENCE_CONFIG[old].label} → ${CONFIDENCE_CONFIG[level].label}`,
      clientId, dealId, entityType: "deal", entityId: dealId, userId: user?.id,
      metadata: { field: "deal_confidence", old_value: old, new_value: level },
    });
  };

  const current = CONFIDENCE_CONFIG[value] ?? CONFIDENCE_CONFIG.MEDIUM;

  return (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-muted-foreground mr-0.5">Szanse:</span>
      {LEVELS.map(level => {
        const cfg = CONFIDENCE_CONFIG[level];
        const isActive = level === value;
        return (
          <button
            key={level}
            onClick={() => handleSelect(level)}
            title={cfg.label}
            className={`text-base leading-none p-0.5 rounded transition-all ${
              isActive
                ? "scale-125 ring-1 ring-primary/40 bg-primary/10"
                : "opacity-40 hover:opacity-80 hover:scale-110"
            }`}
          >
            {cfg.emoji}
          </button>
        );
      })}
      <span className={`text-xs font-medium ml-1 ${current.color}`}>{current.label}</span>
    </div>
  );
}

/** Show a non-blocking toast to prompt confidence update */
export function showConfidenceUpdateToast(
  dealId: string,
  clientId: string | null | undefined,
  currentConfidence: DealConfidence,
  activityTypeLabel: string,
  userId: string | undefined,
  onUpdated?: () => void,
) {
  const toastRef = toast({
    title: "Chcesz zaktualizować szanse?",
    description: (
      <div className="flex items-center gap-1 mt-1 flex-wrap">
        {LEVELS.map(level => {
          const cfg = CONFIDENCE_CONFIG[level];
          const isActive = level === currentConfidence;
          return (
            <button
              key={level}
              onClick={async () => {
                if (level !== currentConfidence) {
                  const oldLabel = CONFIDENCE_CONFIG[currentConfidence].label;
                  await supabase.from("deals").update({ deal_confidence: level } as any).eq("id", dealId);
                  await logTimelineEvent({
                    eventType: "deal_updated" as any,
                    title: `Szanse (negocjacje): ${oldLabel} → ${cfg.label} (po: ${activityTypeLabel})`,
                    clientId, dealId, entityType: "deal", entityId: dealId, userId,
                    metadata: { field: "deal_confidence", old_value: currentConfidence, new_value: level, trigger: activityTypeLabel },
                  });
                  onUpdated?.();
                }
                toastRef.dismiss();
              }}
              className={`text-xs px-2 py-1 rounded-md border transition-colors ${
                isActive
                  ? "border-primary bg-primary/10 font-medium"
                  : "border-border hover:bg-muted"
              }`}
            >
              {cfg.emoji} {cfg.label}
            </button>
          );
        })}
        <button
          onClick={() => toastRef.dismiss()}
          className="text-xs px-2 py-1 rounded-md border border-border text-muted-foreground hover:bg-muted transition-colors"
        >
          Pomiń
        </button>
      </div>
    ),
    duration: 15000,
  });
}
