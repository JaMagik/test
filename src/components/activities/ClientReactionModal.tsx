/**
 * ClientReactionModal – quick-action modal for logging a client's reaction/contact.
 * Logs an event, optionally closes follow-up activities, and creates a next-step task.
 * Dropdowns are loaded from configurable dictionaries (reaction_channels, reaction_topics, reaction_outcomes).
 */
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Plus, X } from "lucide-react";
import { addDays, format } from "date-fns";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertTriangle } from "lucide-react";
import { buildReactionQuickDates, isDateTimeInPast, type DateQuickOption } from "@/utils/datePresets";

interface DictItem { id: string; name: string; }
interface Profile { user_id: string; full_name: string; }
interface UserGroup { id: string; name: string; }

const GOAL_TEMPLATES = [
  "Przygotowanie oferty",
  "Konsultacja techniczna",
  "Umów spotkanie",
  "Poproś o dokumenty",
  "Follow-up po ofercie",
  "Inne",
];

const ACTIVITY_TYPES = [
  { value: "call", label: "Telefon" },
  { value: "meeting", label: "Spotkanie" },
  { value: "email", label: "E-mail" },
  { value: "task", label: "Zadanie" },
];

export interface NextStepData {
  activityType: string;
  goal: string;
  dueDate: string;
  dueTime: string;
  assigneeType: "user" | "group" | "company";
  assigneeUserId?: string | null;
  assigneeGroupId?: string | null;
  ccUserIds?: string[];
  note?: string;
}

export interface ClientReactionResult {
  channel: string;
  regarding: string;
  outcome: string;
  note?: string;
  closeFollowUps: boolean;
  nextStep?: NextStepData;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onConfirm: (result: ClientReactionResult) => void;
  clientName?: string;
}

// QUICK_DATES moved to useMemo inside component to avoid stale module-level dates

export default function ClientReactionModal({ open, onOpenChange, onConfirm, clientName }: Props) {
  const [channel, setChannel] = useState("");
  const [regarding, setRegarding] = useState("");
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [closeFollowUps, setCloseFollowUps] = useState(true);

  // Next step
  const [createNextStep, setCreateNextStep] = useState(false);
  const [nsType, setNsType] = useState("task");
  const [nsGoal, setNsGoal] = useState("");
  const [nsDate, setNsDate] = useState(() => format(addDays(new Date(), 1), "yyyy-MM-dd"));
  const [nsTime, setNsTime] = useState("10:00");
  const [nsAssigneeType, setNsAssigneeType] = useState<"user" | "group" | "company">("group");
  const [nsAssigneeUserId, setNsAssigneeUserId] = useState<string>("");
  const [nsAssigneeGroupId, setNsAssigneeGroupId] = useState<string>("");
  const [nsCcUserIds, setNsCcUserIds] = useState<string[]>([]);
  
  // Fresh quick dates computed on each render cycle
  const quickDates = useMemo(() => buildReactionQuickDates(), []);
  
  function getQuickDate(offsetDays: number, time: string) {
    const d = addDays(new Date(), offsetDays);
    return { date: format(d, "yyyy-MM-dd"), time };
  }

  // Dictionaries
  const [channels, setChannels] = useState<DictItem[]>([]);
  const [topics, setTopics] = useState<DictItem[]>([]);
  const [outcomes, setOutcomes] = useState<DictItem[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [groups, setGroups] = useState<UserGroup[]>([]);

  useEffect(() => {
    if (!open) return;
    Promise.all([
      supabase.from("reaction_channels").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("reaction_topics").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("reaction_outcomes").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("profiles").select("user_id, full_name").order("full_name"),
      supabase.from("user_groups").select("id, name").eq("is_active", true).order("sort_order"),
    ]).then(([ch, tp, oc, pr, gr]) => {
      setChannels((ch.data as DictItem[]) ?? []);
      setTopics((tp.data as DictItem[]) ?? []);
      setOutcomes((oc.data as DictItem[]) ?? []);
      setProfiles((pr.data as Profile[]) ?? []);
      const grData = (gr.data as UserGroup[]) ?? [];
      setGroups(grData);
      // Default group to Handlowcy
      const handlowcy = grData.find(g => g.name.toLowerCase().includes("handlow"));
      if (handlowcy) setNsAssigneeGroupId(handlowcy.id);
    });
  }, [open]);

  // Auto-suggestions based on outcome
  useEffect(() => {
    if (!outcome) return;
    const outcomeLower = outcome.toLowerCase();

    if (outcomeLower.includes("chce zmian") || outcomeLower.includes("kolejna oferta")) {
      setCreateNextStep(true);
      setNsType("task");
      setNsGoal("Przygotowanie oferty");
      const d = getQuickDate(2, "09:00");
      setNsDate(d.date);
      setNsTime(d.time);
      setNsAssigneeType("group");
      const handlowcy = groups.find(g => g.name.toLowerCase().includes("handlow"));
      if (handlowcy) setNsAssigneeGroupId(handlowcy.id);
    } else if (outcomeLower.includes("oddzwon")) {
      setCreateNextStep(true);
      setNsType("call");
      setNsGoal("Follow-up po ofercie");
      const d = getQuickDate(1, "10:00");
      setNsDate(d.date);
      setNsTime(d.time);
      setNsAssigneeType("group");
      const handlowcy = groups.find(g => g.name.toLowerCase().includes("handlow"));
      if (handlowcy) setNsAssigneeGroupId(handlowcy.id);
    }
  }, [outcome, groups]);

  const canConfirm = !!channel && !!regarding && !!outcome;
  const nsDateInPast = createNextStep && nsDate && nsTime && isDateTimeInPast(nsDate, nsTime);
  const nextStepValid = !createNextStep || (!!nsGoal && !!nsDate && !!nsTime && !nsDateInPast);

  const resetForm = () => {
    setChannel(""); setRegarding(""); setOutcome(""); setNote("");
    setCloseFollowUps(true);
    setCreateNextStep(false); setNsType("task"); setNsGoal("");
    setNsDate(format(addDays(new Date(), 1), "yyyy-MM-dd")); setNsTime("10:00");
    setNsAssigneeType("group"); setNsAssigneeUserId(""); setNsCcUserIds([]);
  };

  const handleClose = () => {
    onOpenChange(false);
    resetForm();
  };

  const handleConfirm = () => {
    const result: ClientReactionResult = {
      channel, regarding, outcome,
      note: note.trim() || undefined,
      closeFollowUps,
    };
    if (createNextStep && nsGoal) {
      result.nextStep = {
        activityType: nsType,
        goal: nsGoal,
        dueDate: nsDate,
        dueTime: nsTime,
        assigneeType: nsAssigneeType,
        assigneeUserId: nsAssigneeType === "user" ? nsAssigneeUserId || null : null,
        assigneeGroupId: nsAssigneeType === "group" ? nsAssigneeGroupId || null : null,
        ccUserIds: nsCcUserIds.length > 0 ? nsCcUserIds : undefined,
      };
    }
    onConfirm(result);
    handleClose();
  };

  const toggleCc = (userId: string) => {
    setNsCcUserIds(prev => prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]);
  };

  const selectedQuickDate = quickDates.find(q => q.date === nsDate && q.time === nsTime);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="max-w-md max-h-[94vh] overflow-y-auto" onPointerDownOutside={e => e.preventDefault()} onInteractOutside={e => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-4 w-4 text-primary" />
            Reakcja klienta
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {/* Channel */}
          <div className="space-y-1">
            <Label className="text-xs">Kanał *</Label>
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Wybierz kanał..." /></SelectTrigger>
              <SelectContent>
                {channels.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Topic */}
          <div className="space-y-1">
            <Label className="text-xs">Temat *</Label>
            <Select value={regarding} onValueChange={setRegarding}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Wybierz temat..." /></SelectTrigger>
              <SelectContent>
                {topics.map(t => <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Outcome */}
          <div className="space-y-1">
            <Label className="text-xs">Wynik *</Label>
            <Select value={outcome} onValueChange={setOutcome}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Wybierz wynik..." /></SelectTrigger>
              <SelectContent>
                {outcomes.map(o => <SelectItem key={o.id} value={o.name}>{o.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Note */}
          <div className="space-y-1">
            <Label className="text-xs">Notatka (opcjonalnie)</Label>
            <Textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Szczegóły reakcji..."
              className="min-h-[48px] text-sm resize-none"
            />
          </div>

          {/* Close follow-ups */}
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="flex items-start gap-2">
              <Checkbox
                id="close-followups"
                checked={closeFollowUps}
                onCheckedChange={(c) => setCloseFollowUps(!!c)}
                className="mt-0.5"
              />
              <label htmlFor="close-followups" className="text-xs cursor-pointer leading-relaxed">
                <span className="font-medium">Zamknij otwarte follow-upy</span>
                <span className="text-muted-foreground block">jako zrealizowane innym kanałem (follow-upy, telefony follow-up po ofercie itp.)</span>
              </label>
            </div>
          </div>

          {/* ═══════════════ NEXT STEP SECTION ═══════════════ */}
          <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-3">
            <div className="flex items-start gap-2">
              <Checkbox
                id="create-next-step"
                checked={createNextStep}
                onCheckedChange={(c) => setCreateNextStep(!!c)}
                className="mt-0.5"
              />
              <label htmlFor="create-next-step" className="text-xs cursor-pointer leading-relaxed">
                <span className="font-medium">Zaplanuj zadanie po tej reakcji</span>
                <span className="text-muted-foreground block">Kolejny krok (opcjonalnie)</span>
              </label>
            </div>

            {createNextStep && (
              <div className="space-y-3 pt-1 border-t border-border/50">
                {/* Activity type */}
                <div className="space-y-1">
                  <Label className="text-xs">Typ zadania</Label>
                  <div className="flex gap-1 flex-wrap">
                    {ACTIVITY_TYPES.map(at => (
                      <Button
                        key={at.value}
                        type="button"
                        size="sm"
                        variant={nsType === at.value ? "default" : "outline"}
                        className="h-7 text-xs px-2"
                        onClick={() => setNsType(at.value)}
                      >
                        {at.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Goal template */}
                <div className="space-y-1">
                  <Label className="text-xs">Cel / powód *</Label>
                  <Select value={nsGoal} onValueChange={setNsGoal}>
                    <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Wybierz cel / powód..." /></SelectTrigger>
                    <SelectContent>
                      {GOAL_TEMPLATES.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                {/* Quick date buttons */}
                <div className="space-y-1">
                  <Label className="text-xs">Termin *</Label>
                  <div className="flex gap-1 flex-wrap">
                    {quickDates.map(q => (
                      <Button
                        key={q.label}
                        type="button"
                        size="sm"
                        variant={selectedQuickDate?.label === q.label ? "default" : "outline"}
                        className="h-7 text-xs px-2"
                        onClick={() => { setNsDate(q.date); setNsTime(q.time); }}
                      >
                        {q.label}
                      </Button>
                    ))}
                  </div>
                  <div className="flex gap-2 mt-1">
                    <Input type="date" value={nsDate} onChange={e => setNsDate(e.target.value)} className="h-8 text-xs flex-1" />
                    <Input type="time" value={nsTime} onChange={e => setNsTime(e.target.value)} className="h-8 text-xs w-24" />
                  </div>
                  {nsDateInPast && (
                    <Alert variant="destructive" className="py-2 px-3">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="text-xs">Termin musi być w przyszłości.</AlertDescription>
                    </Alert>
                  )}
                </div>

                {/* Assignment */}
                <div className="space-y-1">
                  <Label className="text-xs">Przypisz do</Label>
                  <div className="flex gap-1 mb-1">
                    {(["group", "user", "company"] as const).map(t => (
                      <Button
                        key={t}
                        type="button"
                        size="sm"
                        variant={nsAssigneeType === t ? "default" : "outline"}
                        className="h-7 text-xs px-2"
                        onClick={() => setNsAssigneeType(t)}
                      >
                        {t === "group" ? "Grupa" : t === "user" ? "Użytkownik" : "Firma"}
                      </Button>
                    ))}
                  </div>
                  {nsAssigneeType === "group" && (
                    <Select value={nsAssigneeGroupId} onValueChange={setNsAssigneeGroupId}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Wybierz grupę..." /></SelectTrigger>
                      <SelectContent>
                        {groups.map(g => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                  {nsAssigneeType === "user" && (
                    <Select value={nsAssigneeUserId} onValueChange={setNsAssigneeUserId}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Wybierz użytkownika..." /></SelectTrigger>
                      <SelectContent>
                        {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                {/* CC */}
                <div className="space-y-1">
                  <Label className="text-xs">Do wiadomości (CC)</Label>
                  <p className="text-[10px] text-muted-foreground">Nie zmienia głównego wykonawcy</p>
                  {nsCcUserIds.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {nsCcUserIds.map(uid => {
                        const p = profiles.find(pr => pr.user_id === uid);
                        return (
                          <Badge key={uid} variant="default" className="text-[10px] h-5 px-1.5 gap-0.5">
                            {p?.full_name ?? "?"}
                            <X className="h-2.5 w-2.5 cursor-pointer hover:text-destructive" onClick={() => toggleCc(uid)} />
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                  <Select value="" onValueChange={(uid) => { if (uid && !nsCcUserIds.includes(uid)) toggleCc(uid); }}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Dodaj osobę do wiadomości..." /></SelectTrigger>
                    <SelectContent>
                      {profiles.filter(p => !nsCcUserIds.includes(p.user_id)).map(p => (
                        <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={handleClose}>Anuluj</Button>
            <Button className="flex-1" disabled={!canConfirm || !nextStepValid} onClick={handleConfirm}>Zapisz</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
