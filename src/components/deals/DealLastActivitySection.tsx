import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Activity, MessageSquare, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ACTIVITY_TYPE_MAP, DEFAULT_ACTIVITY_CFG } from "@/utils/activityConfig";

interface Props {
  dealId: string | null;
  onOpenHistory?: () => void;
  refreshKey?: number;
}

interface LastActivity {
  id: string;
  title: string;
  activity_type: string;
  outcome: string | null;
  outcome_note: string | null;
  status: string;
  due_date: string | null;
  due_time: string | null;
  created_at: string;
  assigned_to: string | null;
  description: string | null;
}

interface LastNote {
  text: string;
  source: "outcome_note" | "activity_description" | "event_note";
  sourceLabel: string;
  activityId?: string;
}

const OUTCOME_LABELS: Record<string, string> = {
  connected: "Dodzwoniłem się",
  no_answer: "Nie odebrał",
  busy: "Zajęte",
  wrong_number: "Błędny numer",
  voicemail: "Poczta głosowa",
  callback_scheduled: "Umówiono kontakt później",
  held: "Spotkanie odbyło się",
  no_show: "Klient nie przyszedł",
  canceled_by_client: "Klient odwołał",
  canceled_by_company: "My odwołaliśmy",
  rescheduled: "Przełożone",
  sent: "Wysłano",
  failed: "Nie wysłano",
  completed: "Wykonano",
};

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  done: { label: "Wykonane", className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" },
  canceled: { label: "Anulowane", className: "bg-destructive/10 text-destructive" },
  open: { label: "Otwarte", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
};

export default function DealLastActivitySection({ dealId, onOpenHistory, refreshKey }: Props) {
  const [lastActivity, setLastActivity] = useState<LastActivity | null>(null);
  const [lastNote, setLastNote] = useState<LastNote | null>(null);
  const [userName, setUserName] = useState<string>("");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!dealId) return;
    loadData();
  }, [dealId, refreshKey]);

  const loadData = async () => {
    if (!dealId) return;

    // 1) Last completed/canceled activity
    const { data: lastAct } = await supabase
      .from("activities")
      .select("id, title, activity_type, outcome, outcome_note, status, due_date, due_time, created_at, assigned_to, description, completed_at, goal_id")
      .eq("deal_id", dealId)
      .in("status", ["done", "canceled"])
      .not("activity_type", "in", '("status_change","file_upload","system")')
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    setLastActivity(lastAct as LastActivity | null);

    // Load user name
    if (lastAct?.assigned_to) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", lastAct.assigned_to)
        .maybeSingle();
      setUserName(prof?.full_name ?? "");
    }

    // 2) Last operational note
    // a) outcome_note from last done/canceled activity
    if (lastAct?.outcome_note) {
      setLastNote({
        text: lastAct.outcome_note,
        source: "outcome_note",
        sourceLabel: "Notatka z wyniku",
        activityId: lastAct.id,
      });
      return;
    }

    // b) description from last activity
    const { data: lastActWithDesc } = await supabase
      .from("activities")
      .select("id, description")
      .eq("deal_id", dealId)
      .in("status", ["done", "canceled"])
      .not("description", "is", null)
      .not("activity_type", "in", '("status_change","file_upload","system")')
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastActWithDesc?.description) {
      setLastNote({
        text: lastActWithDesc.description,
        source: "activity_description",
        sourceLabel: "Opis działania",
        activityId: lastActWithDesc.id,
      });
      return;
    }

    // c) last note_added event
    const { data: lastEvent } = await supabase
      .from("events")
      .select("id, description")
      .eq("deal_id", dealId)
      .eq("event_type", "note_added")
      .not("description", "is", null)
      .order("event_date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastEvent?.description) {
      setLastNote({
        text: lastEvent.description,
        source: "event_note",
        sourceLabel: "Notatka z historii",
      });
      return;
    }

    setLastNote(null);
  };

  if (!lastActivity && !lastNote) return null;

  const cfg = lastActivity ? (ACTIVITY_TYPE_MAP[lastActivity.activity_type] ?? DEFAULT_ACTIVITY_CFG) : null;
  const Icon = cfg?.icon;
  const statusInfo = lastActivity ? STATUS_LABELS[lastActivity.status] ?? STATUS_LABELS.open : null;
  const outcomeLabel = lastActivity?.outcome ? (OUTCOME_LABELS[lastActivity.outcome] ?? lastActivity.outcome) : null;

  return (
    <div className="rounded-lg border border-border p-3 space-y-3">
      {/* Last Activity */}
      {lastActivity && cfg && Icon && statusInfo && (
        <div>
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <Activity className="h-3.5 w-3.5" /> Ostatnia aktywność
          </div>
          <div className="flex items-start gap-2 text-sm">
            <Icon className={cn("h-4 w-4 shrink-0 mt-0.5", cfg.color)} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-medium truncate">{lastActivity.title}</span>
                <Badge className={cn("text-[10px] h-4 px-1.5 border-0", statusInfo.className)}>
                  {statusInfo.label}
                </Badge>
                {outcomeLabel && (
                  <Badge variant="outline" className="text-[10px] h-4 px-1.5">
                    {outcomeLabel}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 flex-wrap">
                {lastActivity.due_date && (
                  <span>
                    📅 {new Date(lastActivity.due_date).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" })}
                    {lastActivity.due_time && ` ${lastActivity.due_time.slice(0, 5)}`}
                  </span>
                )}
                {(lastActivity as any).completed_at && (
                  <span className="text-success">
                    ✓ {new Date((lastActivity as any).completed_at).toLocaleDateString("pl-PL", { day: "numeric", month: "short" })}
                    {` ${new Date((lastActivity as any).completed_at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}`}
                  </span>
                )}
                {userName && <span>· {userName}</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Last Operational Note */}
      {lastNote && (
        <div>
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <MessageSquare className="h-3.5 w-3.5" /> Ostatnia notatka
            <Badge variant="outline" className="text-[9px] h-3.5 px-1 font-normal ml-1">{lastNote.sourceLabel}</Badge>
          </div>
          <div className="text-sm text-foreground">
            <p className={cn("whitespace-pre-wrap break-words", !expanded && "line-clamp-2")}>
              {lastNote.text}
            </p>
            {lastNote.text.length > 120 && (
              <button
                onClick={() => {
                  if (onOpenHistory) onOpenHistory();
                  else setExpanded(!expanded);
                }}
                className="text-xs text-primary hover:underline mt-1 inline-flex items-center gap-0.5"
              >
                {expanded ? "Zwiń" : "Pokaż więcej"} <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
