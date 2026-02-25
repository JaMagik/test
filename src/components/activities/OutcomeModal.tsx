/**
 * OutcomeModal – unified modal for closing/canceling activities.
 * Handles: call, meeting, email, task
 * Loaded from DB dictionaries (activity_outcome_definitions, etc.)
 * Step 2: "Next step" planner after confirming outcome.
 */
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import {
  Phone, Users, Mail, CheckSquare,
  PhoneMissed, PhoneOff, VoicemailIcon, CalendarDays, RefreshCcw,
  CheckCircle2, X, Send, AlertCircle, Clock, Ban, ArrowRight,
  Plus, Calendar, AlertTriangle
} from "lucide-react";
import type { OutcomeResult } from "@/hooks/useActivityActions";
import {
  toLocalDateStr, addLocalDays, addBusinessDays, tomorrow10, isDateTimeInPast,
  buildDayOptions, buildCallTimeOptions,
  TIME_OPTIONS,
  type DateQuickOption,
} from "@/utils/datePresets";
import { PRIORITY_OPTIONS, DEFAULT_PRIORITY, type PriorityValue } from "@/utils/priorityConfig";
import { getStageNextStepConfig, getSimpleTileConfig, type NextStepTile, type NextStepTileKey } from "@/utils/stageNextStepConfig";

// ── Static fallback icons ──────────────────────────────────────────────────────
const ICON_MAP: Record<string, React.ElementType> = {
  connected: Phone,
  no_answer: PhoneMissed,
  busy: PhoneOff,
  wrong_number: X,
  voicemail: VoicemailIcon,
  callback_scheduled: CalendarDays,
  held: CheckCircle2,
  no_show: Users,
  canceled_by_client: X,
  canceled_by_company: X,
  rescheduled: RefreshCcw,
  sent: Send,
  failed: AlertCircle,
  completed: CheckSquare,
};

const COLOR_MAP: Record<string, string> = {
  done: "text-green-600",
  canceled: "text-destructive",
  open: "text-blue-500",
};

const NEXT_STEP_TYPES = [
  { value: "call", label: "📞 Telefon" },
  { value: "meeting", label: "👥 Spotkanie" },
  { value: "email", label: "✉️ E-mail" },
  { value: "task", label: "✓ Zadanie" },
];

// Outcomes that should prompt "next step" planning
// Only successful contact outcomes should prompt "next step" planning
const OUTCOMES_NEEDING_NEXT_STEP = new Set([
  "connected", "held", "callback_scheduled",
]);

// ── Call-specific next step tiles (fallback when no stage context) ─────────────
const DEFAULT_CALL_NEXT_STEP_TILES: NextStepTile[] = [
  { key: "meeting", label: "Spotkanie", icon: "👥", desc: "Zaplanuj wizytę / spotkanie" },
  { key: "offer_prep", label: "Zadanie: Przygotuj ofertę", icon: "📝", desc: "Zaplanuj z terminem" },
  { key: "callback", label: "Telefon: Oddzwonić później", icon: "📞", desc: "Follow-up z celem" },
];

type MeetingPlace = "teren" | "biuro";

interface MeetingTypeDef {
  value: string;
  label: string;
  defaultPlace: MeetingPlace;
}

const MEETING_TYPES: MeetingTypeDef[] = [
  { value: "wizja_pomiary", label: "Wizja / pomiary", defaultPlace: "teren" },
  { value: "pomiar_dodatkowy", label: "Pomiar dodatkowy", defaultPlace: "teren" },
  { value: "podpisanie_umowy", label: "Podpisanie umowy", defaultPlace: "biuro" },
  { value: "spotkanie_informacyjne", label: "Spotkanie informacyjne", defaultPlace: "biuro" },
  { value: "spotkanie_biznesowe", label: "Spotkanie biznesowe (partner)", defaultPlace: "biuro" },
  { value: "inne", label: "Inne", defaultPlace: "teren" },
];

const GROUP_TECH_ID = "65b8eb2e-906f-4b40-97c0-19bb6853f17c";

const CALLBACK_PURPOSES: { value: string; context: string; defaultGroupId?: string }[] = [
  { value: "Oferta", context: "FOLLOWUP_OFFER" },
  { value: "Dokumenty", context: "FOLLOWUP_DOCS" },
  { value: "Termin / umawianie", context: "FOLLOWUP_TERM" },
  { value: "Kwalifikacja / doprecyzowanie potrzeb", context: "FOLLOWUP_QUAL" },
  { value: "Kontakt techniczny", context: "FOLLOWUP_TECH", defaultGroupId: GROUP_TECH_ID },
  { value: "Reklamacja / serwis", context: "FOLLOWUP_SERVICE" },
  { value: "Inne", context: "FOLLOWUP_OTHER" },
];

// ── DB row types ───────────────────────────────────────────────────────────────
interface OutcomeDef {
  id: string;
  outcome_key: string;
  label: string;
  sort_order: number;
  result_status: string;
  needs_follow_up: boolean;
}
interface ReasonDef {
  id: string;
  label: string;
  sort_order: number;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  activityType: string;
  onConfirm: (result: OutcomeResult) => void;
  currentDueDate?: string | null;
  currentDueTime?: string | null;
  /** Pipeline stage sort_order for stage-aware next step tiles */
  stageSortOrder?: number | null;
}

// (Date quick picker types and builders now imported from @/utils/datePresets)

// ── Sub-component: SmartDateTimePicker ────────────────────────────────────────
interface SmartDateTimePickerProps {
  mode: "call" | "meeting";
  date: string;
  time: string;
  onDateChange: (d: string) => void;
  onTimeChange: (t: string) => void;
}
function SmartDateTimePicker({ mode, date, time, onDateChange, onTimeChange }: SmartDateTimePickerProps) {
  const now = useMemo(() => new Date(), []);
  const quickOpts = useMemo(
    () => (mode === "call" ? buildCallTimeOptions() : buildDayOptions()),
    [mode, now]
  );

  const handleQuick = (opt: DateQuickOption) => {
    if (opt.disabled) return;
    onDateChange(opt.date);
    onTimeChange(opt.time);
  };

  const isSelected = (opt: DateQuickOption) => opt.date === date && opt.time === time;

  const displayDate = useMemo(() => {
    if (!date) return "";
    const [y, m, d] = date.split("-");
    return `${d}.${m}.${y}`;
  }, [date]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {quickOpts.map((opt) => (
          <div key={opt.label} className="relative group">
            <button
              type="button"
              onClick={() => handleQuick(opt)}
              disabled={opt.disabled}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                isSelected(opt)
                  ? "bg-primary text-primary-foreground border-primary"
                  : opt.disabled
                  ? "bg-muted text-muted-foreground border-border opacity-50 cursor-not-allowed"
                  : opt.warning
                  ? "bg-accent text-accent-foreground border-border ring-1 ring-destructive/30 hover:bg-accent/80"
                  : "bg-background text-foreground border-border hover:bg-muted"
              )}
            >
              <span className="flex items-center gap-1">
                {mode === "call" && opt.label.startsWith("+") && <Clock className="h-3 w-3" />}
                {opt.disabled && <Ban className="h-3 w-3" />}
                {opt.label}
              </span>
            </button>
            {opt.tooltip && (
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 z-50 hidden group-hover:block">
                <div className="bg-foreground text-background text-xs rounded px-2 py-1 whitespace-nowrap shadow-lg">
                  {opt.tooltip}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-2 items-end">
        <div className="flex-1 space-y-1">
          <Label className="text-xs text-muted-foreground">Data</Label>
          <Input
            type="date"
            value={date}
            onChange={e => onDateChange(e.target.value)}
            className="h-9 text-sm"
          />
        </div>
        <div className="w-28 space-y-1">
          <Label className="text-xs text-muted-foreground">Godzina</Label>
          <Select value={time} onValueChange={onTimeChange}>
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="10:00" />
            </SelectTrigger>
            <SelectContent className="max-h-48">
              {TIME_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

// ── Next Step Planner ─────────────────────────────────────────────────────────
interface NextStepPlannerProps {
  activityType: string;
  nextStepType: string;
  nextStepDate: string;
  nextStepTime: string;
  nextStepNote: string;
  onTypeChange: (v: string) => void;
  onDateChange: (v: string) => void;
  onTimeChange: (v: string) => void;
  onNoteChange: (v: string) => void;
}

const NOTE_TEMPLATES: Record<string, string[]> = {
  call: [
    "Cel: przedstawienie oferty",
    "Cel: potwierdzenie zainteresowania",
    "Cel: umówienie spotkania",
    "Cel: follow-up po spotkaniu",
    "Cel: zapytanie o decyzję",
  ],
  meeting: [
    "Cel: prezentacja oferty",
    "Cel: omówienie szczegółów technicznych",
    "Cel: negocjacje warunków",
    "Cel: podpisanie umowy",
  ],
  email: [
    "Cel: wysłanie oferty",
    "Cel: potwierdzenie ustaleń",
    "Cel: przypomnienie o decyzji",
  ],
  task: [
    "Cel: przygotowanie dokumentów",
    "Cel: weryfikacja danych",
    "Cel: kontakt wewnętrzny",
  ],
};

function NextStepPlanner({
  activityType, nextStepType, nextStepDate, nextStepTime, nextStepNote,
  onTypeChange, onDateChange, onTimeChange, onNoteChange
}: NextStepPlannerProps) {
  const mode = nextStepType === "meeting" ? "meeting" : "call";
  const templates = NOTE_TEMPLATES[nextStepType] ?? NOTE_TEMPLATES.call;

  return (
    <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3">
      <div className="flex items-center gap-2">
        <ArrowRight className="h-4 w-4 text-primary" />
        <p className="text-sm font-semibold text-primary">Następny krok</p>
      </div>

      {/* Type selector */}
      <div className="flex gap-1.5 flex-wrap">
        {NEXT_STEP_TYPES.map(t => (
          <button
            key={t.value}
            type="button"
            onClick={() => onTypeChange(t.value)}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
              nextStepType === t.value
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-foreground border-border hover:bg-muted"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Date & time */}
      <SmartDateTimePicker
        mode={mode}
        date={nextStepDate}
        time={nextStepTime}
        onDateChange={onDateChange}
        onTimeChange={onTimeChange}
      />

      {/* Note with quick templates */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Cel / powód rozmowy</Label>
        <div className="flex flex-wrap gap-1">
          {templates.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => onNoteChange(t)}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] border transition-all",
                nextStepNote === t
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:bg-muted hover:text-foreground"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <Textarea
          value={nextStepNote}
          onChange={e => onNoteChange(e.target.value)}
          placeholder="Co ustalić, cel / powód rozmowy..."
          className="min-h-[40px] text-sm resize-none"
        />
      </div>
    </div>
  );
}


// ── Main Modal ─────────────────────────────────────────────────────────────────
export function OutcomeModal({
  open, onOpenChange, activityType, onConfirm, currentDueDate, currentDueTime, stageSortOrder,
}: Props) {
  const [outcomes, setOutcomes] = useState<OutcomeDef[]>([]);
  const [cancelReasons, setCancelReasons] = useState<ReasonDef[]>([]);
  const [rescheduleReasons, setRescheduleReasons] = useState<ReasonDef[]>([]);

  const [selectedOutcome, setSelectedOutcome] = useState<OutcomeDef | null>(null);
  const [outcomeNote, setOutcomeNote] = useState("");
  const [canceledReason, setCanceledReason] = useState("");
  const [canceledBy, setCanceledBy] = useState<"client" | "company" | "other">("client");
  const [canceledNote, setCanceledNote] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleNote, setRescheduleNote] = useState("");

  const [newDueDate, setNewDueDate] = useState(tomorrow10().date);
  const [newDueTime, setNewDueTime] = useState("10:00");
  const [showFollowUp, setShowFollowUp] = useState<boolean | null>(null);
  const [followUpDate, setFollowUpDate] = useState(tomorrow10().date);
  const [followUpTime, setFollowUpTime] = useState("10:00");

  // Next step state
  const [showNextStep, setShowNextStep] = useState<boolean | null>(null);
  const [nextStepType, setNextStepType] = useState(activityType);
  const [nextStepDate, setNextStepDate] = useState(tomorrow10().date);
  const [nextStepTime, setNextStepTime] = useState("10:00");
  const [nextStepNote, setNextStepNote] = useState("");

  // Call-specific next step state
  const [callNextStep, setCallNextStep] = useState<NextStepTileKey | null>(null);
  const [meetingType, setMeetingType] = useState(MEETING_TYPES[0].value);
  const [meetingPlace, setMeetingPlace] = useState<MeetingPlace>(MEETING_TYPES[0].defaultPlace);
  const [meetingDate, setMeetingDate] = useState(toLocalDateStr(addLocalDays(new Date(), 2)));
  const [meetingTime, setMeetingTime] = useState("10:00");
  const [callbackPurpose, setCallbackPurpose] = useState(CALLBACK_PURPOSES[0].value);
  const [callbackCustomPurpose, setCallbackCustomPurpose] = useState("");
  const [callbackDate, setCallbackDate] = useState(tomorrow10().date);
  const [callbackTime, setCallbackTime] = useState("10:00");
  const [callbackNote, setCallbackNote] = useState("");
  const [callbackAssigneeType, setCallbackAssigneeType] = useState<"user" | "group" | "company">("user");
  const [callbackAssigneeUserId, setCallbackAssigneeUserId] = useState("");
  const [callbackAssigneeGroupId, setCallbackAssigneeGroupId] = useState("");

  // Offer prep state
  const defaultOfferDate = useMemo(() => toLocalDateStr(addBusinessDays(new Date(), 2)), []);
  const [offerPrepDate, setOfferPrepDate] = useState(defaultOfferDate);
  const [offerPrepTime, setOfferPrepTime] = useState("09:00");
  const [offerPrepPriority, setOfferPrepPriority] = useState<PriorityValue>(DEFAULT_PRIORITY);
  const [offerPrepNote, setOfferPrepNote] = useState("");
  const [offerPrepAssigneeType, setOfferPrepAssigneeType] = useState<"user" | "group" | "company">("group");
  const [offerPrepAssigneeUserId, setOfferPrepAssigneeUserId] = useState("");
  const [offerPrepAssigneeGroupId, setOfferPrepAssigneeGroupId] = useState("");

  // Users / groups for assignment picker
  const [usersList, setUsersList] = useState<{ id: string; label: string }[]>([]);
  const [groupsList, setGroupsList] = useState<{ id: string; name: string }[]>([]);

  // Stage-aware tiles config
  const stageConfig = useMemo(() => getStageNextStepConfig(stageSortOrder), [stageSortOrder]);
  const activeTiles: NextStepTile[] = useMemo(() => stageConfig?.tiles ?? DEFAULT_CALL_NEXT_STEP_TILES, [stageConfig]);

  // Simple tile state (email_offer, email_reminder, meeting_signing)
  const [simpleTileDate, setSimpleTileDate] = useState(tomorrow10().date);
  const [simpleTileTime, setSimpleTileTime] = useState("10:00");

  // Whether to show "next step" prompt (after outcome selection, before confirm)
  const shouldPromptNextStep = useMemo(() => {
    if (!selectedOutcome) return false;
    if (activityType !== "call" && activityType !== "meeting") return false;
    return OUTCOMES_NEEDING_NEXT_STEP.has(selectedOutcome.outcome_key);
  }, [selectedOutcome, activityType]);

  // Load dictionaries + users/groups
  useEffect(() => {
    if (!open) return;
    Promise.all([
      supabase.from("activity_outcome_definitions" as any)
        .select("*").eq("activity_type", activityType).eq("is_active", true).order("sort_order"),
      supabase.from("activity_cancel_reason_definitions" as any)
        .select("*").eq("activity_type", activityType).eq("is_active", true).order("sort_order"),
      supabase.from("activity_reschedule_reason_definitions" as any)
        .select("*").eq("activity_type", activityType).eq("is_active", true).order("sort_order"),
      supabase.from("profiles" as any).select("id, first_name, last_name").order("first_name"),
      supabase.from("user_groups").select("id, name").eq("is_active", true).order("name"),
    ]).then(([outRes, cancelRes, reschedRes, usersRes, groupsRes]) => {
      setOutcomes((outRes.data as any) ?? []);
      setCancelReasons((cancelRes.data as any) ?? []);
      setRescheduleReasons((reschedRes.data as any) ?? []);
      setUsersList(((usersRes.data as any) ?? []).map((u: any) => ({ id: u.id, label: `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.id })));
      setGroupsList((groupsRes.data as any) ?? []);
    });
  }, [open, activityType]);

  // Reset when closed
  useEffect(() => {
    if (!open) {
      setSelectedOutcome(null);
      setOutcomeNote("");
      setCanceledReason("");
      setCanceledBy("client");
      setCanceledNote("");
      setRescheduleReason("");
      setRescheduleNote("");
      const tom = tomorrow10();
      setNewDueDate(tom.date);
      setNewDueTime("10:00");
      setShowFollowUp(null);
      setFollowUpDate(tom.date);
      setFollowUpTime("10:00");
      setShowNextStep(null);
      setNextStepType(activityType);
      setNextStepDate(tom.date);
      setNextStepTime("10:00");
      setNextStepNote("");
      setCallNextStep(null);
      setMeetingType(MEETING_TYPES[0].value);
      setMeetingPlace(MEETING_TYPES[0].defaultPlace);
      setMeetingDate(toLocalDateStr(addLocalDays(new Date(), 2)));
      setMeetingTime("10:00");
      setCallbackPurpose(CALLBACK_PURPOSES[0].value);
      setCallbackCustomPurpose("");
      setCallbackDate(tom.date);
      setCallbackTime("10:00");
      setCallbackNote("");
      setCallbackAssigneeType("user");
      setCallbackAssigneeUserId("");
      setCallbackAssigneeGroupId("");
      const bd2 = toLocalDateStr(addBusinessDays(new Date(), 2));
      setOfferPrepDate(bd2);
      setOfferPrepTime("09:00");
      setOfferPrepPriority(DEFAULT_PRIORITY);
      setOfferPrepNote("");
      setOfferPrepAssigneeType("group");
      setOfferPrepAssigneeUserId("");
      setOfferPrepAssigneeGroupId("");
      setSimpleTileDate(tom.date);
      setSimpleTileTime("10:00");
    }
  }, [open, activityType]);

  // Pre-fill reschedule date for meetings
  useEffect(() => {
    if (currentDueDate) {
      const d = addLocalDays(new Date(currentDueDate), 7);
      setNewDueDate(toLocalDateStr(d));
      setNewDueTime("10:00");
    } else {
      const tom = tomorrow10();
      setNewDueDate(tom.date);
      setNewDueTime("10:00");
    }
  }, [currentDueDate]);

  // Reset next step prompt when outcome changes
  useEffect(() => {
    setShowNextStep(null);
    setCallNextStep(null);
  }, [selectedOutcome]);

  // Apply default assignment from stageConfig when callNextStep changes
  useEffect(() => {
    if (callNextStep && stageConfig) {
      if (callNextStep === "offer_prep") {
        setOfferPrepAssigneeType(stageConfig.defaultAssigneeType);
        setOfferPrepAssigneeGroupId(stageConfig.defaultAssigneeGroupId);
      }
    }
  }, [callNextStep, stageConfig]);

  const handleClose = () => onOpenChange(false);

  const isRescheduled = selectedOutcome?.outcome_key === "rescheduled";
  const isCanceled = selectedOutcome?.result_status === "canceled";
  const needsFollowUpPrompt = selectedOutcome?.needs_follow_up && showFollowUp === null;

  // For calls: use the new 3-tile system instead of generic next step
  const isCallNextStep = activityType === "call" && shouldPromptNextStep;
  const needsCallNextStepPrompt = isCallNextStep && callNextStep === null && !needsFollowUpPrompt && !isRescheduled;

  // For non-calls: keep the old generic next step prompt
  const needsNextStepPrompt = !isCallNextStep && shouldPromptNextStep && showNextStep === null && !needsFollowUpPrompt && !isRescheduled;

  // Past-date validation
  const reschedulePast = isRescheduled && isDateTimeInPast(newDueDate, newDueTime);
  const followUpPast = showFollowUp === true && isDateTimeInPast(followUpDate, followUpTime);
  const nextStepPast = showNextStep === true && isDateTimeInPast(nextStepDate, nextStepTime);
  const meetingPast = callNextStep === "meeting" && isDateTimeInPast(meetingDate, meetingTime);
  const callbackPast = callNextStep === "callback" && isDateTimeInPast(callbackDate, callbackTime);
  const offerPrepPast = callNextStep === "offer_prep" && isDateTimeInPast(offerPrepDate, offerPrepTime);
  const isSimpleTile = callNextStep && !!getSimpleTileConfig(callNextStep);
  const simpleTilePast = isSimpleTile && isDateTimeInPast(simpleTileDate, simpleTileTime);

  const canConfirm =
    !!selectedOutcome &&
    !needsFollowUpPrompt &&
    !needsNextStepPrompt &&
    !needsCallNextStepPrompt &&
    (!isCanceled || canceledReason.trim()) &&
    (!isRescheduled || newDueDate) &&
    (showNextStep !== true || !!nextStepDate) &&
    !reschedulePast && !followUpPast && !nextStepPast && !meetingPast && !callbackPast && !offerPrepPast && !simpleTilePast;

  const handleConfirm = () => {
    if (!selectedOutcome) return;

    let resolvedCanceledBy: string | undefined;
    if (selectedOutcome.outcome_key === "canceled_by_client") resolvedCanceledBy = "client";
    else if (selectedOutcome.outcome_key === "canceled_by_company") resolvedCanceledBy = "company";
    else if (isCanceled) resolvedCanceledBy = canceledBy;

    // Build call-specific next step
    let nextStep: OutcomeResult["nextStep"] = undefined;

    if (isCallNextStep && callNextStep === "meeting") {
      const mtDef = MEETING_TYPES.find(m => m.value === meetingType);
      const mtLabel = mtDef?.label ?? meetingType;
      const placeLabel = meetingPlace === "teren" ? "Teren" : "Biuro";
      nextStep = {
        activityType: "meeting",
        title: `Spotkanie (${placeLabel}): ${mtLabel}`,
        dueDate: meetingDate,
        dueTime: meetingTime,
        note: outcomeNote || undefined,
        meetingType,
        meetingPlace,
        callNextStepKey: "meeting",
      };
    } else if (isCallNextStep && callNextStep === "offer_prep") {
      nextStep = {
        activityType: "task",
        title: "Przygotowanie oferty",
        dueDate: offerPrepDate,
        dueTime: offerPrepTime,
        note: offerPrepNote || outcomeNote || undefined,
        callNextStepKey: "offer_prep",
        priority: offerPrepPriority,
        assigneeType: offerPrepAssigneeType,
        assigneeUserId: offerPrepAssigneeUserId || undefined,
        assigneeGroupId: offerPrepAssigneeGroupId || undefined,
      };
    } else if (isCallNextStep && callNextStep === "callback") {
      const purpose = callbackPurpose === "Inne" && callbackCustomPurpose.trim()
        ? callbackCustomPurpose.trim() : callbackPurpose;
      const ctx = CALLBACK_PURPOSES.find(p => p.value === callbackPurpose)?.context ?? "FOLLOWUP_OTHER";
      nextStep = {
        activityType: "call",
        title: `Telefon: Follow-up — ${purpose}`,
        dueDate: callbackDate,
        dueTime: callbackTime,
        note: callbackNote || undefined,
        callNextStepKey: "callback",
        followupContext: ctx,
        callbackPurposeLabel: purpose,
        assigneeType: callbackAssigneeType,
        assigneeUserId: callbackAssigneeUserId || undefined,
        assigneeGroupId: callbackAssigneeGroupId || undefined,
      };
    } else if (isCallNextStep && callNextStep && getSimpleTileConfig(callNextStep)) {
      // Simple tiles: email_offer, email_reminder, meeting_signing
      const cfg = getSimpleTileConfig(callNextStep)!;
      nextStep = {
        activityType: cfg.activityType,
        title: cfg.title,
        dueDate: simpleTileDate,
        dueTime: simpleTileTime,
        note: outcomeNote || undefined,
        callNextStepKey: callNextStep as any,
        assigneeType: stageConfig?.defaultAssigneeType,
        assigneeGroupId: stageConfig?.defaultAssigneeGroupId,
      };
    } else if (showNextStep === true) {
      nextStep = {
        activityType: nextStepType,
        title: `Follow-up: ${NEXT_STEP_TYPES.find(t => t.value === nextStepType)?.label.replace(/^[^\s]+ /, "") ?? nextStepType}`,
        dueDate: nextStepDate,
        dueTime: nextStepTime,
        note: nextStepNote || undefined,
      };
    }

    const result: OutcomeResult = {
      outcome: selectedOutcome.outcome_key,
      outcome_note: outcomeNote || undefined,
      status: selectedOutcome.result_status as "done" | "canceled" | "open",
      canceled_by: resolvedCanceledBy,
      canceled_reason: isCanceled ? canceledReason || undefined : undefined,
      canceled_note: isCanceled ? canceledNote || undefined : undefined,
      reschedule_reason: isRescheduled ? rescheduleReason || undefined : undefined,
      reschedule_note: isRescheduled ? rescheduleNote || undefined : undefined,
      newDueDate: isRescheduled ? newDueDate : undefined,
      newDueTime: isRescheduled ? newDueTime : undefined,
      createFollowUp: showFollowUp === true,
      followUpDate: showFollowUp ? followUpDate : undefined,
      followUpTime: showFollowUp ? followUpTime : undefined,
      nextStep,
    };

    onConfirm(result);
    handleClose();
  };

  const typeIcon = () => {
    if (activityType === "call") return <Phone className="h-4 w-4 text-primary" />;
    if (activityType === "meeting") return <Users className="h-4 w-4 text-primary" />;
    if (activityType === "email") return <Mail className="h-4 w-4 text-primary" />;
    return <CheckSquare className="h-4 w-4 text-primary" />;
  };
  const typeLabel = () => {
    if (activityType === "call") return "Wynik telefonu";
    if (activityType === "meeting") return "Wynik spotkania";
    if (activityType === "email") return "Wynik e-maila";
    return "Zamknij zadanie";
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-sm max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            {typeIcon()}
            {typeLabel()}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {/* ── Outcome options ── */}
          <div className="grid grid-cols-2 gap-2">
            {outcomes.map(opt => {
              const Icon = ICON_MAP[opt.outcome_key] ?? CheckSquare;
              const selected = selectedOutcome?.outcome_key === opt.outcome_key;
              const colorClass = COLOR_MAP[opt.result_status] ?? "text-foreground";
              return (
                <button
                  key={opt.id}
                  onClick={() => { setSelectedOutcome(opt); setShowFollowUp(null); }}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 px-3 py-3.5 rounded-xl border-2 text-center transition-all text-sm",
                    selected
                      ? "border-primary bg-primary/10 text-primary font-semibold shadow-sm"
                      : "border-border hover:bg-muted/50 hover:border-muted-foreground/30 text-foreground"
                  )}
                >
                  <Icon className={cn("h-5 w-5", selected ? "text-primary" : colorClass)} />
                  <span className="text-xs leading-tight">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* ── RESCHEDULED (meetings) ── */}
          {isRescheduled && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nowy termin spotkania</p>
              <SmartDateTimePicker
                mode="meeting"
                date={newDueDate}
                time={newDueTime}
                onDateChange={setNewDueDate}
                onTimeChange={setNewDueTime}
              />
              {reschedulePast && (
                <Alert variant="destructive" className="py-2 px-3">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">Termin musi być w przyszłości.</AlertDescription>
                </Alert>
              )}
              {rescheduleReasons.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs">Powód przełożenia</Label>
                  <Select value={rescheduleReason} onValueChange={setRescheduleReason}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Wybierz powód..." /></SelectTrigger>
                    <SelectContent>
                      {rescheduleReasons.map(r => <SelectItem key={r.id} value={r.label}>{r.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-1">
                <Label className="text-xs">Notatka (opcjonalnie)</Label>
                <Textarea value={rescheduleNote} onChange={e => setRescheduleNote(e.target.value)} placeholder="Dodatkowe info..." className="min-h-[48px] text-sm" />
              </div>
            </div>
          )}

          {/* ── CANCELED ── */}
          {isCanceled && !isRescheduled && (
            <div className="space-y-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3">
              <p className="text-xs font-semibold text-destructive uppercase tracking-wide">Szczegóły anulowania</p>
              <div className="space-y-1">
                <Label className="text-xs">Powód anulowania *</Label>
                {cancelReasons.length > 0 ? (
                  <Select value={canceledReason} onValueChange={setCanceledReason}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Wybierz powód..." /></SelectTrigger>
                    <SelectContent>
                      {cancelReasons.map(r => <SelectItem key={r.id} value={r.label}>{r.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <textarea
                    value={canceledReason}
                    onChange={e => setCanceledReason(e.target.value)}
                    placeholder="Powód..."
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm min-h-[60px] resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                  />
                )}
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Notatka (opcjonalnie)</Label>
                <Textarea value={canceledNote} onChange={e => setCanceledNote(e.target.value)} placeholder="Dodatkowe info..." className="min-h-[48px] text-sm" />
              </div>
            </div>
          )}

          {/* ── FOLLOW-UP PROMPT (no_answer / busy calls) ── */}
          {selectedOutcome?.needs_follow_up && showFollowUp === null && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-sm font-medium">Utworzyć follow-up?</p>
              <p className="text-xs text-muted-foreground">Zaplanuj kolejny telefon automatycznie.</p>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" onClick={() => setShowFollowUp(true)}>Tak</Button>
                <Button size="sm" variant="outline" className="flex-1" onClick={() => setShowFollowUp(false)}>Nie</Button>
              </div>
            </div>
          )}

          {/* ── FOLLOW-UP DATE ── */}
          {showFollowUp === true && activityType === "call" && (
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Termin follow-up</p>
              <SmartDateTimePicker
                mode="call"
                date={followUpDate}
                time={followUpTime}
                onDateChange={setFollowUpDate}
                onTimeChange={setFollowUpTime}
              />
              {followUpPast && (
                <Alert variant="destructive" className="py-2 px-3">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription className="text-xs">Termin musi być w przyszłości.</AlertDescription>
                </Alert>
              )}
            </div>
          )}

          {/* ── GENERAL NOTE ── */}
          {selectedOutcome && !isRescheduled && !isCanceled && (
            <div className="space-y-1">
              <Label className="text-xs">Notatka z rozmowy (opcjonalnie)</Label>
              <Textarea
                value={outcomeNote}
                onChange={e => setOutcomeNote(e.target.value)}
                placeholder="Co ustalono, wnioski, następne kroki..."
                className="min-h-[60px] text-sm"
              />
            </div>
          )}

          {/* ── EMAIL FAILED NOTE ── */}
          {selectedOutcome && activityType === "email" && selectedOutcome.outcome_key === "failed" && (
            <div className="space-y-1">
              <Label className="text-xs">Powód niewyslania (opcjonalnie)</Label>
              <Textarea
                value={canceledReason}
                onChange={e => setCanceledReason(e.target.value)}
                placeholder="Powód błędu..."
                className="min-h-[48px] text-sm"
              />
            </div>
          )}

          {/* ── CALL-SPECIFIC NEXT STEP (3 tiles) ── */}
          {isCallNextStep && selectedOutcome && !isRescheduled && !isCanceled && (showFollowUp !== null || !selectedOutcome.needs_follow_up) && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3">
              <div className="flex items-center gap-2">
                <ArrowRight className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold text-primary">Zaplanuj następny krok</p>
              </div>

              <div className="grid gap-2">
                {activeTiles.map(t => (
                  <button
                    key={t.key}
                    onClick={() => setCallNextStep(t.key)}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-lg border transition-all text-left",
                      callNextStep === t.key
                        ? "ring-2 ring-primary bg-primary/10 border-primary"
                        : "border-border hover:bg-muted/50"
                    )}
                  >
                    <span className="text-lg">{t.icon}</span>
                    <div>
                      <span className="text-sm font-medium block">{t.label}</span>
                      <span className="text-[11px] text-muted-foreground">{t.desc}</span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Meeting sub-form */}
              {callNextStep === "meeting" && (
                <div className="space-y-2 pl-2 border-l-2 border-primary/30">
                  <div className="space-y-1">
                    <Label className="text-xs">Rodzaj spotkania</Label>
                    <Select value={meetingType} onValueChange={v => {
                      setMeetingType(v);
                      const def = MEETING_TYPES.find(m => m.value === v);
                      if (def) setMeetingPlace(def.defaultPlace);
                    }}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {MEETING_TYPES.map(mt => <SelectItem key={mt.value} value={mt.value}>{mt.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Place tiles */}
                  <div className="space-y-1">
                    <Label className="text-xs">Miejsce</Label>
                    <div className="flex gap-2">
                      {([
                        { val: "teren" as const, label: "📍 Teren" },
                        { val: "biuro" as const, label: "🏢 Biuro" },
                      ]).map(p => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => setMeetingPlace(p.val)}
                          className={cn(
                            "flex-1 px-3 py-2 rounded-lg border text-sm font-medium transition-all text-center",
                            meetingPlace === p.val
                              ? "ring-2 ring-primary bg-primary/10 border-primary text-primary"
                              : "border-border hover:bg-muted/50 text-foreground"
                          )}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SmartDateTimePicker
                    mode="meeting"
                    date={meetingDate}
                    time={meetingTime}
                    onDateChange={setMeetingDate}
                    onTimeChange={setMeetingTime}
                  />
                  {meetingPast && (
                    <Alert variant="destructive" className="py-2 px-3">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="text-xs">Termin musi być w przyszłości.</AlertDescription>
                    </Alert>
                  )}
                </div>
              )}

              {/* Offer prep sub-form */}
              {callNextStep === "offer_prep" && (
                <div className="space-y-2 pl-2 border-l-2 border-primary/30">
                  {/* Quick date chips (business days) */}
                  <div className="space-y-1">
                    <Label className="text-xs">Termin</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {(() => {
                        const now = new Date();
                        const chips = [
                          { label: "Jutro 10:00", date: toLocalDateStr(addLocalDays(now, 1)), time: "10:00" },
                          { label: "+2 dni rob. 09:00", date: toLocalDateStr(addBusinessDays(now, 2)), time: "09:00" },
                          { label: "+3 dni rob. 10:00", date: toLocalDateStr(addBusinessDays(now, 3)), time: "10:00" },
                        ];
                        return chips.map(c => {
                          const active = c.date === offerPrepDate && c.time === offerPrepTime;
                          const dow = new Date(c.date).getDay();
                          const isWeekend = dow === 0 || dow === 6;
                          return (
                            <button
                              key={c.label}
                              type="button"
                              onClick={() => { setOfferPrepDate(c.date); setOfferPrepTime(c.time); }}
                              disabled={isWeekend}
                              className={cn(
                                "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                                active ? "bg-primary text-primary-foreground border-primary"
                                  : isWeekend ? "bg-muted text-muted-foreground border-border opacity-50 cursor-not-allowed"
                                  : "bg-background text-foreground border-border hover:bg-muted"
                              )}
                            >
                              {c.label}
                            </button>
                          );
                        });
                      })()}
                    </div>
                    <div className="flex gap-2">
                      <Input type="date" value={offerPrepDate} onChange={e => setOfferPrepDate(e.target.value)} className="flex-1 h-8 text-sm" />
                      <Select value={offerPrepTime} onValueChange={setOfferPrepTime}>
                        <SelectTrigger className="w-24 h-8 text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent className="max-h-48">
                          {TIME_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {offerPrepPast && (
                    <Alert variant="destructive" className="py-2 px-3">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="text-xs">Termin musi być w przyszłości.</AlertDescription>
                    </Alert>
                  )}

                  {/* Assignment */}
                  <div className="space-y-1">
                    <Label className="text-xs">Przypisz do</Label>
                    <div className="flex gap-1.5 mb-1">
                      {([
                        { val: "user" as const, lbl: "Użytkownik" },
                        { val: "group" as const, lbl: "Grupa" },
                        { val: "company" as const, lbl: "Firma" },
                      ]).map(a => (
                        <button
                          key={a.val}
                          type="button"
                          onClick={() => setOfferPrepAssigneeType(a.val)}
                          className={cn(
                            "px-2 py-0.5 rounded text-xs border transition-all",
                            offerPrepAssigneeType === a.val
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          {a.lbl}
                        </button>
                      ))}
                    </div>
                    {offerPrepAssigneeType === "user" && (
                      <Select value={offerPrepAssigneeUserId || "__none__"} onValueChange={v => setOfferPrepAssigneeUserId(v === "__none__" ? "" : v)}>
                        <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Wybierz użytkownika..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">— brak —</SelectItem>
                          {usersList.map(u => <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                    {offerPrepAssigneeType === "group" && (
                      <Select value={offerPrepAssigneeGroupId || "__none__"} onValueChange={v => setOfferPrepAssigneeGroupId(v === "__none__" ? "" : v)}>
                        <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Wybierz grupę..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">— brak —</SelectItem>
                          {groupsList.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  </div>

                  {/* Priority */}
                  <div className="space-y-1">
                    <Label className="text-xs">Priorytet</Label>
                    <div className="flex gap-1.5">
                      {PRIORITY_OPTIONS.map(p => (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() => setOfferPrepPriority(p.value as PriorityValue)}
                          className={cn(
                            "px-2 py-0.5 rounded text-xs border transition-all flex items-center gap-1",
                            offerPrepPriority === p.value
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          <span className={cn("w-2 h-2 rounded-full", p.dotClass)} />
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Note */}
                  <div className="space-y-1">
                    <Label className="text-xs">Notatka (opcjonalnie)</Label>
                    <Textarea
                      value={offerPrepNote}
                      onChange={e => setOfferPrepNote(e.target.value)}
                      placeholder="Dodatkowe info do zadania..."
                      className="min-h-[40px] text-sm resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Callback sub-form */}
              {callNextStep === "callback" && (
                <div className="space-y-2 pl-2 border-l-2 border-primary/30">
                  <div className="space-y-1">
                    <Label className="text-xs">Cel rozmowy</Label>
                    <Select value={callbackPurpose} onValueChange={v => {
                      setCallbackPurpose(v);
                      const cpDef = CALLBACK_PURPOSES.find(p => p.value === v);
                      if (cpDef?.defaultGroupId) {
                        setCallbackAssigneeType("group");
                        setCallbackAssigneeGroupId(cpDef.defaultGroupId);
                      }
                    }}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CALLBACK_PURPOSES.map(cp => <SelectItem key={cp.value} value={cp.value}>{cp.value}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {callbackPurpose === "Inne" && (
                    <Input
                      value={callbackCustomPurpose}
                      onChange={e => setCallbackCustomPurpose(e.target.value)}
                      placeholder="Opisz cel..."
                      className="h-8 text-sm"
                    />
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Jutro 10:00", days: 1, time: "10:00" },
                      { label: "+3 dni 10:00", days: 3, time: "10:00" },
                      { label: "+7 dni 09:00", days: 7, time: "09:00" },
                    ].map(opt => {
                      const d = toLocalDateStr(addLocalDays(new Date(), opt.days));
                      const active = d === callbackDate && opt.time === callbackTime;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => { setCallbackDate(d); setCallbackTime(opt.time); }}
                          className={cn(
                            "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                            active
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <Input type="date" value={callbackDate} onChange={e => setCallbackDate(e.target.value)} className="flex-1 h-8 text-sm" />
                    <Input type="time" value={callbackTime} onChange={e => setCallbackTime(e.target.value)} className="w-24 h-8 text-sm" />
                  </div>
                  {callbackPast && (
                    <Alert variant="destructive" className="py-2 px-3">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="text-xs">Termin musi być w przyszłości.</AlertDescription>
                    </Alert>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs">Notatka (opcjonalnie)</Label>
                    <Textarea
                      value={callbackNote}
                      onChange={e => setCallbackNote(e.target.value)}
                      placeholder="Dodatkowe info..."
                      className="min-h-[40px] text-sm resize-none"
                    />
                  </div>

                  {/* Assignment */}
                  <div className="space-y-1">
                    <Label className="text-xs">Przypisz do</Label>
                    <div className="flex gap-1.5 mb-1">
                      {([
                        { val: "user" as const, lbl: "Użytkownik" },
                        { val: "group" as const, lbl: "Grupa" },
                        { val: "company" as const, lbl: "Firma" },
                      ]).map(a => (
                        <button
                          key={a.val}
                          type="button"
                          onClick={() => setCallbackAssigneeType(a.val)}
                          className={cn(
                            "px-2 py-0.5 rounded text-xs border transition-all",
                            callbackAssigneeType === a.val
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          {a.lbl}
                        </button>
                      ))}
                    </div>
                    {callbackAssigneeType === "user" && (
                      <Select value={callbackAssigneeUserId || "__none__"} onValueChange={v => setCallbackAssigneeUserId(v === "__none__" ? "" : v)}>
                        <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Wybierz użytkownika..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">— brak —</SelectItem>
                          {usersList.map(u => <SelectItem key={u.id} value={u.id}>{u.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                    {callbackAssigneeType === "group" && (
                      <Select value={callbackAssigneeGroupId || "__none__"} onValueChange={v => setCallbackAssigneeGroupId(v === "__none__" ? "" : v)}>
                        <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Wybierz grupę..." /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">— brak —</SelectItem>
                          {groupsList.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              )}

              {/* Simple tile sub-form (email_offer, email_reminder, meeting_signing) */}
              {callNextStep && getSimpleTileConfig(callNextStep) && (
                <div className="space-y-2 pl-2 border-l-2 border-primary/30">
                  <p className="text-xs font-medium">{getSimpleTileConfig(callNextStep)!.title}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Jutro 10:00", days: 1, time: "10:00" },
                      { label: "+2 dni 10:00", days: 2, time: "10:00" },
                      { label: "+3 dni 10:00", days: 3, time: "10:00" },
                    ].map(opt => {
                      const d = toLocalDateStr(addLocalDays(new Date(), opt.days));
                      const active = d === simpleTileDate && opt.time === simpleTileTime;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => { setSimpleTileDate(d); setSimpleTileTime(opt.time); }}
                          className={cn(
                            "px-2.5 py-1 rounded-md text-xs font-medium border transition-all",
                            active ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-foreground border-border hover:bg-muted"
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <Input type="date" value={simpleTileDate} onChange={e => setSimpleTileDate(e.target.value)} className="flex-1 h-8 text-sm" />
                    <Select value={simpleTileTime} onValueChange={setSimpleTileTime}>
                      <SelectTrigger className="w-24 h-8 text-sm"><SelectValue /></SelectTrigger>
                      <SelectContent className="max-h-48">
                        {TIME_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {simpleTilePast && (
                    <Alert variant="destructive" className="py-2 px-3">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="text-xs">Termin musi być w przyszłości.</AlertDescription>
                    </Alert>
                  )}
                  {stageConfig && (
                    <p className="text-[11px] text-muted-foreground">
                      Domyślne przypisanie: {stageConfig.defaultAssigneeGroupLabel}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── GENERIC NEXT STEP PROMPT (for meetings, not calls) ── */}
          {needsNextStepPrompt && (showFollowUp !== null || !selectedOutcome?.needs_follow_up) && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold text-primary">Zaplanować następny krok?</p>
              </div>
              <p className="text-xs text-muted-foreground">
                Utrzymaj kontakt – zaplanuj kolejne działanie.
              </p>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1 gap-1" onClick={() => setShowNextStep(true)}>
                  <Plus className="h-3 w-3" /> Zaplanuj
                </Button>
                <Button size="sm" variant="outline" className="flex-1" onClick={() => setShowNextStep(false)}>
                  Pomiń
                </Button>
              </div>
            </div>
          )}

          {/* ── NEXT STEP PLANNER (generic, for meetings) ── */}
          {showNextStep === true && (
            <NextStepPlanner
              activityType={activityType}
              nextStepType={nextStepType}
              nextStepDate={nextStepDate}
              nextStepTime={nextStepTime}
              nextStepNote={nextStepNote}
              onTypeChange={setNextStepType}
              onDateChange={setNextStepDate}
              onTimeChange={setNextStepTime}
              onNoteChange={setNextStepNote}
            />
          )}

          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={handleClose}>Anuluj</Button>
            <Button
              className="flex-1"
              disabled={!canConfirm}
              onClick={handleConfirm}
            >
              Zapisz
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Outcome label helper ──────────────────────────────────────────────────────
export function getOutcomeLabel(outcome: string | null | undefined): string | null {
  if (!outcome) return null;
  const LABELS: Record<string, string> = {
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
  return LABELS[outcome] ?? outcome;
}
