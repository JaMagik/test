/**
 * useActivityActions – shared hook for all Activity status/outcome operations.
 * Used in Activities, DealActivitiesTab, ClientProfile (via ActivityQuickButtons).
 */
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { logDealEvent } from "@/utils/dealEventLogger";
import { addBusinessDays, toLocalDateStr } from "@/utils/datePresets";

export interface OutcomeResult {
  outcome: string;
  outcome_note?: string;
  canceled_reason?: string;
  canceled_by?: string;
  canceled_note?: string;
  reschedule_reason?: string;
  reschedule_note?: string;
  status: "done" | "canceled" | "open";
  newDueDate?: string;
  newDueTime?: string;
  createFollowUp?: boolean;
  followUpDate?: string;
  followUpTime?: string;
  nextStep?: {
    activityType: string;
    title: string;
    dueDate: string;
    dueTime: string;
    note?: string;
    meetingType?: string;
    meetingPlace?: string;
    callNextStepKey?: "meeting" | "offer_prep" | "callback" | "email_offer" | "email_reminder" | "meeting_signing";
    followupContext?: string;
    callbackPurposeLabel?: string;
    priority?: string;
    assigneeType?: string;
    assigneeUserId?: string;
    assigneeGroupId?: string;
  };
}

export interface ActivityBase {
  id: string;
  title: string;
  activity_type: string;
  client_id?: string | null;
  deal_id?: string | null;
  assigned_to?: string | null;
  priority?: string | null;
  scope?: string | null;
  due_date?: string | null;
  due_time?: string | null;
  status?: string | null;
  created_by?: string | null;
  metadata?: any;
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

const CANCELED_BY_LABELS: Record<string, string> = {
  client: "Klient", company: "Firma", other: "Inne"
};

const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  call: "Telefon", meeting: "Spotkanie", email: "E-mail", task: "Zadanie", visit: "Wizyta"
};

export interface PostOutcomeAction {
  type: "wrong_number_decision" | "measurement_offer_prompt";
  activityId: string;
  dealId: string;
  clientId?: string | null;
}

export function useActivityActions(onRefresh: () => void, onPostAction?: (action: PostOutcomeAction) => void) {
  const { user } = useAuth();

  /** Reopen (set status=open) */
  const reopenActivity = async (activity: ActivityBase) => {
    await supabase
      .from("activities")
      .update({ status: "open", is_done: false, outcome: null, completed_at: null } as any)
      .eq("id", activity.id);

    await logTimelineEvent({
      eventType: "activity_reopened",
      title: `Ponownie otwarto: ${activity.title}`,
      description: `Przywrócono do statusu "Otwarte"`,
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: activity.id,
      userId: user?.id,
      metadata: {
        activity_type: activity.activity_type,
        activity_type_label: ACTIVITY_TYPE_LABELS[activity.activity_type] ?? activity.activity_type,
        original_due_date: activity.due_date,
        original_due_time: activity.due_time,
      },
    });
    toast({ title: "Przywrócono działanie" });
    onRefresh();
  };

  /** Mark done directly (for email/task without modal) */
  const markDoneDirect = async (activity: ActivityBase, outcomeKey?: string) => {
    await supabase
      .from("activities")
      .update({ status: "done", is_done: true, outcome: outcomeKey ?? null, completed_at: new Date().toISOString() } as any)
      .eq("id", activity.id);

    const outcomeLabel = outcomeKey ? (OUTCOME_LABELS[outcomeKey] ?? outcomeKey) : undefined;

    await logTimelineEvent({
      eventType: "activity_completed",
      title: `Wykonano: ${activity.title}`,
      description: outcomeLabel ? `Wynik: ${outcomeLabel}` : `Zamknięto jako wykonane`,
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: activity.id,
      userId: user?.id,
      metadata: {
        activity_type: activity.activity_type,
        activity_type_label: ACTIVITY_TYPE_LABELS[activity.activity_type] ?? activity.activity_type,
        outcome: outcomeKey,
        outcome_label: outcomeLabel,
        original_due_date: activity.due_date,
        original_due_time: activity.due_time,
      },
    });
    toast({ title: "Oznaczono jako wykonane" });
    onRefresh();
  };

  /** Cancel directly (for simple types without modal) */
  const cancelDirect = async (activity: ActivityBase) => {
    await supabase
      .from("activities")
      .update({ status: "canceled", is_done: false } as any)
      .eq("id", activity.id);

    await logTimelineEvent({
      eventType: "activity_canceled",
      title: `Anulowano: ${activity.title}`,
      description: `Działanie zostało anulowane`,
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: activity.id,
      userId: user?.id,
      metadata: {
        activity_type: activity.activity_type,
        activity_type_label: ACTIVITY_TYPE_LABELS[activity.activity_type] ?? activity.activity_type,
        original_due_date: activity.due_date,
        original_due_time: activity.due_time,
      },
    });
    toast({ title: "Anulowano działanie" });
    onRefresh();
  };

  /** Apply outcome result from modal */
  const applyOutcome = async (activity: ActivityBase, result: OutcomeResult) => {
    const updateData: Record<string, any> = {
      outcome: result.outcome,
      outcome_note: result.outcome_note ?? null,
      canceled_reason: result.canceled_reason ?? null,
      canceled_by: result.canceled_by ?? null,
      canceled_note: result.canceled_note ?? null,
      reschedule_reason: result.reschedule_reason ?? null,
      reschedule_note: result.reschedule_note ?? null,
      status: result.status,
      is_done: result.status === "done",
      completed_at: result.status === "done" ? new Date().toISOString() : null,
    };

    if (result.newDueDate) {
      updateData.due_date = result.newDueDate;
      updateData.due_time = result.newDueTime ?? activity.due_time ?? null;
    }

    await supabase.from("activities").update(updateData as any).eq("id", activity.id);

    // Determine event type
    const eventType =
      result.status === "done"
        ? "activity_completed"
        : result.status === "canceled"
        ? "activity_canceled"
        : "activity_updated";

    const titlePrefix =
      result.status === "done"
        ? "Wykonano"
        : result.status === "canceled"
        ? "Anulowano"
        : "Przełożono";

    const actTypeLabel = ACTIVITY_TYPE_LABELS[activity.activity_type] ?? activity.activity_type;
    const outcomeLabel = result.outcome ? (OUTCOME_LABELS[result.outcome] ?? result.outcome) : undefined;
    const canceledByLabel = result.canceled_by ? (CANCELED_BY_LABELS[result.canceled_by] ?? result.canceled_by) : undefined;

    // Build human-readable description
    const descParts: string[] = [];
    if (outcomeLabel) descParts.push(`Wynik: ${outcomeLabel}`);
    if (result.outcome_note) descParts.push(`Notatka: ${result.outcome_note}`);
    if (canceledByLabel) descParts.push(`Odwołał: ${canceledByLabel}`);
    if (result.canceled_reason) descParts.push(`Powód: ${result.canceled_reason}`);
    if (result.canceled_note) descParts.push(result.canceled_note);
    if (result.reschedule_reason) descParts.push(`Przyczyna przełożenia: ${result.reschedule_reason}`);
    if (result.reschedule_note) descParts.push(result.reschedule_note);
    if (result.newDueDate) {
      descParts.push(`Nowy termin: ${result.newDueDate}${result.newDueTime ? ` o ${result.newDueTime}` : ""}`);
    }

    await logTimelineEvent({
      eventType,
      title: `${titlePrefix}: ${activity.title}`,
      description: descParts.join(" · ") || undefined,
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: activity.id,
      userId: user?.id,
      metadata: {
        activity_type: activity.activity_type,
        activity_type_label: actTypeLabel,
        outcome: result.outcome,
        outcome_label: outcomeLabel,
        outcome_note: result.outcome_note,
        canceled_by: result.canceled_by,
        canceled_by_label: canceledByLabel,
        canceled_reason: result.canceled_reason,
        canceled_note: result.canceled_note,
        reschedule_reason: result.reschedule_reason,
        reschedule_note: result.reschedule_note,
        original_due_date: activity.due_date,
        original_due_time: activity.due_time,
        new_due_date: result.newDueDate,
        new_due_time: result.newDueTime,
      },
    });

    // Create additional note_added events for notes from activities
    const notesToLog: { label: string; text: string }[] = [];
    if (result.outcome_note) notesToLog.push({ label: "Notatka z wyniku", text: result.outcome_note });
    if (result.canceled_note) notesToLog.push({ label: "Notatka z anulowania", text: result.canceled_note });
    if (result.reschedule_note) notesToLog.push({ label: "Notatka z przełożenia", text: result.reschedule_note });

    for (const note of notesToLog) {
      await logTimelineEvent({
        eventType: "note_added",
        title: `Notatka z działania: ${actTypeLabel}`,
        description: note.text,
        clientId: activity.client_id,
        dealId: activity.deal_id,
        entityType: "activity",
        entityId: activity.id,
        userId: user?.id,
        metadata: {
          activity_id: activity.id,
          activity_type: activity.activity_type,
          activity_type_label: actTypeLabel,
          outcome: result.outcome,
          outcome_label: outcomeLabel,
          status: result.status,
          note_source: note.label,
        },
      });
    }

    // Follow-up for no_answer / busy / voicemail calls (with idempotency)
    if (result.createFollowUp && result.followUpDate) {
      // Idempotency: check if an open phone with same title and ±15min due already exists
      let skipFollowUp = false;
      if (activity.activity_type === "call" && activity.deal_id) {
        const followUpTitle = `Follow-up: ${activity.title}`;
        const { data: existingFU } = await supabase
          .from("activities")
          .select("id, due_date, due_time")
          .eq("deal_id", activity.deal_id)
          .eq("activity_type", "call")
          .eq("title", followUpTitle)
          .eq("status", "open")
          .limit(5);
        if (existingFU && existingFU.length > 0) {
          // Check if any have matching date (±1 day is close enough)
          const fuDate = result.followUpDate;
          const hasSimilar = existingFU.some(e => {
            if (!e.due_date) return false;
            const diff = Math.abs(new Date(e.due_date).getTime() - new Date(fuDate).getTime());
            return diff <= 24 * 60 * 60 * 1000; // ±1 day
          });
          if (hasSimilar) skipFollowUp = true;
        }
      }

      if (!skipFollowUp) {
        await supabase.from("activities").insert({
          title: `Follow-up: ${activity.title}`,
          activity_type: activity.activity_type,
          due_date: result.followUpDate,
          due_time: result.followUpTime ?? "10:00",
          priority: activity.priority ?? "medium",
          client_id: activity.client_id,
          deal_id: activity.deal_id,
          assigned_to: activity.assigned_to,
          created_by: user?.id,
          status: "open",
          scope: activity.scope ?? "my",
          description: `Follow-up po: ${activity.title}`,
        } as any);

        await logTimelineEvent({
          eventType: "activity_created",
          title: `Zaplanowano follow-up: ${activity.title}`,
          description: `Nowy ${actTypeLabel.toLowerCase()} na ${result.followUpDate}${result.followUpTime ? ` o ${result.followUpTime}` : ""}`,
          clientId: activity.client_id,
          dealId: activity.deal_id,
          entityType: "activity",
          userId: user?.id,
          metadata: {
            activity_type: activity.activity_type,
            activity_type_label: actTypeLabel,
            due_date: result.followUpDate,
            due_time: result.followUpTime,
            is_follow_up: true,
          },
        });
      }
    }

    // Next step (manual planned next action after closing)
    if (result.nextStep) {
      const ns = result.nextStep;
      const nsTypeLabel = ACTIVITY_TYPE_LABELS[ns.activityType] ?? ns.activityType;

      // ── Callback with deduplication ──
      if (ns.callNextStepKey === "callback" && ns.followupContext && activity.deal_id) {
        const todayStr = new Date().toISOString().slice(0, 10);
        const { data: existingFU } = await supabase
          .from("activities")
          .select("id, title, activity_type, due_date, due_time, metadata, description")
          .eq("deal_id", activity.deal_id)
          .eq("status", "open")
          .eq("activity_type", "call");

        const match = (existingFU ?? []).find((e: any) => {
          const hasCtx = e.metadata?.followup_context === ns.followupContext;
          const hasTitle = (e.title || "").includes("Follow-up") && (e.title || "").includes(ns.callbackPurposeLabel ?? "");
          const isFuture = e.due_date && e.due_date >= todayStr;
          return (hasCtx || hasTitle) && isFuture;
        });

        if (match) {
          // Update existing follow-up
          const appendNote = `Zaktualizowano po wyniku telefonu`;
          const existingDesc = match.description || "";
          await supabase.from("activities").update({
            due_date: ns.dueDate,
            due_time: ns.dueTime,
            description: existingDesc ? `${existingDesc}\n${appendNote}` : appendNote,
            metadata: { ...(match.metadata as any || {}), followup_context: ns.followupContext, updated_from: activity.id },
          } as any).eq("id", match.id);

          await logTimelineEvent({
            eventType: "activity_updated",
            title: `Zaktualizowano follow-up: ${ns.callbackPurposeLabel} (bez duplikatu)`,
            description: `Nowy termin: ${ns.dueDate} ${ns.dueTime}`,
            clientId: activity.client_id,
            dealId: activity.deal_id,
            entityType: "activity",
            entityId: match.id,
            userId: user?.id,
            metadata: { followup_context: ns.followupContext, source: activity.id },
          });

          toast({ title: "Wynik zapisany", description: `Follow-up zaktualizowany (bez duplikatu)` });
        } else {
          // Create new callback follow-up
          const callbackInsert: Record<string, any> = {
            title: ns.title,
            activity_type: ns.activityType as any,
            due_date: ns.dueDate,
            due_time: ns.dueTime,
            priority: activity.priority ?? "medium",
            client_id: activity.client_id,
            deal_id: activity.deal_id,
            assigned_to: activity.assigned_to,
            created_by: user?.id,
            status: "open",
            scope: activity.scope ?? "my",
            description: ns.note ?? null,
            metadata: { followup_context: ns.followupContext, source_activity: activity.id },
          };

          // Apply custom assignment for callback (e.g. Kontakt techniczny → Dział techniczny)
          if (ns.assigneeType === "user" && ns.assigneeUserId) {
            callbackInsert.assignee_type = "user";
            callbackInsert.assignee_user_id = ns.assigneeUserId;
            callbackInsert.assignee_group_id = null;
            callbackInsert.assigned_to = ns.assigneeUserId;
          } else if (ns.assigneeType === "group" && ns.assigneeGroupId) {
            callbackInsert.assignee_type = "group";
            callbackInsert.assignee_group_id = ns.assigneeGroupId;
            callbackInsert.assignee_user_id = null;
            callbackInsert.assigned_to = null;
            callbackInsert.scope = "company";
          }

          await supabase.from("activities").insert(callbackInsert as any);

          await logTimelineEvent({
            eventType: "activity_created",
            title: `Zaplanowano follow-up telefoniczny: ${ns.callbackPurposeLabel}, termin ${ns.dueDate} ${ns.dueTime}`,
            description: `${nsTypeLabel} na ${ns.dueDate} o ${ns.dueTime}${ns.note ? ` · ${ns.note}` : ""}`,
            clientId: activity.client_id,
            dealId: activity.deal_id,
            entityType: "activity",
            userId: user?.id,
            metadata: { followup_context: ns.followupContext, activity_type: ns.activityType, due_date: ns.dueDate, due_time: ns.dueTime },
          });

          toast({ title: "Wynik zapisany", description: `Zaplanowano: ${ns.title} na ${ns.dueDate}` });
        }
      } else {
        // ── Standard next step creation (meeting, offer_prep, generic) ──
        const insertData: Record<string, any> = {
          title: ns.title,
          activity_type: ns.activityType,
          due_date: ns.dueDate,
          due_time: ns.dueTime,
          priority: ns.priority ?? activity.priority ?? "medium",
          client_id: activity.client_id,
          deal_id: activity.deal_id,
          assigned_to: activity.assigned_to,
          created_by: user?.id,
          status: "open",
          scope: activity.scope ?? "my",
          description: ns.note ?? null,
        };

        // Apply custom assignment if provided
        if (ns.assigneeType === "user" && ns.assigneeUserId) {
          insertData.assignee_type = "user";
          insertData.assignee_user_id = ns.assigneeUserId;
          insertData.assignee_group_id = null;
          insertData.assigned_to = ns.assigneeUserId;
        } else if (ns.assigneeType === "group" && ns.assigneeGroupId) {
          insertData.assignee_type = "group";
          insertData.assignee_group_id = ns.assigneeGroupId;
          insertData.assignee_user_id = null;
          insertData.assigned_to = null;
        } else if (ns.assigneeType === "company") {
          insertData.assignee_type = "company";
          insertData.assignee_group_id = null;
          insertData.assignee_user_id = null;
          insertData.assigned_to = null;
        }

        // Add metadata for special types
        if (ns.callNextStepKey === "offer_prep") {
          insertData.metadata = { task_kind: "OFFER_PREP", task_kind_label: "Przygotuj ofertę" };
        } else if (ns.callNextStepKey === "meeting" && ns.meetingType) {
          insertData.metadata = { meeting_type: ns.meetingType, meeting_place: ns.meetingPlace };
        }

        await supabase.from("activities").insert(insertData as any);

        const placeLabel = ns.meetingPlace === "teren" ? "Teren" : ns.meetingPlace === "biuro" ? "Biuro" : "";
        const historyTitle = ns.callNextStepKey === "meeting"
          ? `Zaplanowano spotkanie: ${ns.meetingType}${placeLabel ? `, ${placeLabel}` : ""}, termin ${ns.dueDate} ${ns.dueTime}`
          : ns.callNextStepKey === "offer_prep"
          ? `Utworzono zadanie: Przygotowanie oferty, termin ${ns.dueDate} ${ns.dueTime} (z wyniku telefonu)`
          : `Zaplanowano: ${ns.title}`;

        await logTimelineEvent({
          eventType: "activity_created",
          title: historyTitle,
          description: `${nsTypeLabel} na ${ns.dueDate} o ${ns.dueTime}${ns.note ? ` · ${ns.note}` : ""}`,
          clientId: activity.client_id,
          dealId: activity.deal_id,
          entityType: "activity",
          userId: user?.id,
          metadata: {
            activity_type: ns.activityType,
            activity_type_label: nsTypeLabel,
            due_date: ns.dueDate,
            due_time: ns.dueTime,
            planned_after: activity.id,
            note: ns.note,
            call_next_step_key: ns.callNextStepKey,
            meeting_type: ns.meetingType,
            meeting_place: ns.meetingPlace,
          },
        });

        // Toast will be overridden below if stage also moves
        let toastDesc = `Zaplanowano: ${ns.title} na ${ns.dueDate}`;
        toast({ title: "Wynik zapisany", description: toastDesc });
      }

      // ── Auto stage transition for meeting and offer_prep ──
      if (activity.deal_id && (ns.callNextStepKey === "meeting" || ns.callNextStepKey === "offer_prep")) {
        const { data: deal } = await supabase
          .from("deals")
          .select("id, pipeline_id, pipeline_stage_id, stage, is_deferred")
          .eq("id", activity.deal_id)
          .single();

        if (deal && deal.pipeline_id && !deal.is_deferred && deal.stage !== "won" && deal.stage !== "lost") {
          const { data: stages } = await supabase
            .from("pipeline_stages")
            .select("id, name, sort_order")
            .eq("pipeline_id", deal.pipeline_id)
            .order("sort_order");

          const currentStage = (stages ?? []).find(s => s.id === deal.pipeline_stage_id);
          // Meeting → "Wizyta umówiona" (sort_order 3), but only if in earlier stages (0-2, 5-6)
          // Offer prep → "Oferta do przygotowania" (sort_order 5)
          const targetSort = ns.callNextStepKey === "meeting" ? 3 : 5;
          const targetStage = (stages ?? []).find(s => s.sort_order === targetSort);

          if (targetStage && currentStage) {
            // For meeting: advance if currently at sort 0-2 or 5-6
            // For offer_prep: advance if currently at sort 0-4
            const shouldMove = ns.callNextStepKey === "meeting"
              ? currentStage.sort_order <= 2 || (currentStage.sort_order >= 5 && currentStage.sort_order <= 6)
              : currentStage.sort_order < targetSort;

            if (shouldMove) {
              await supabase.from("deals").update({ pipeline_stage_id: targetStage.id } as any).eq("id", deal.id);

              await logDealEvent({
                dealId: deal.id,
                clientId: activity.client_id ?? undefined,
                eventType: "stage_changed",
                description: `Auto: ${currentStage.name} → ${targetStage.name} (po wyniku telefonu)`,
                userId: user?.id,
                metadata: {
                  old_stage: currentStage.name,
                  new_stage: targetStage.name,
                  trigger: ns.callNextStepKey,
                  auto: true,
                },
              });

              await logTimelineEvent({
                eventType: "deal_stage_changed",
                title: `Automatyczna zmiana etapu: ${targetStage.name}`,
                description: `${currentStage.name} → ${targetStage.name} (po zaplanowaniu ${ns.callNextStepKey === "meeting" ? "spotkania" : "przygotowania oferty"})`,
                clientId: activity.client_id,
                dealId: deal.id,
                entityType: "deal",
                entityId: deal.id,
                userId: user?.id,
                metadata: {
                  old_stage_id: currentStage.id,
                  new_stage_id: targetStage.id,
                  new_stage_name: targetStage.name,
                  trigger: ns.callNextStepKey,
                  auto: true,
                },
              });

              // Override toast with stage move info
              toast({ title: "Zapisano i przeniesiono", description: `Przeniesiono do: ${targetStage.name}` });
            }
          }
        }
      }
    } else if (result.createFollowUp && result.followUpDate) {
      toast({ title: "Wynik zapisany", description: "Utworzono follow-up." });
    } else {
      toast({ title: "Wynik zapisany" });
    }

    // ── Call outcome → pipeline stage automation ──
    if (activity.activity_type === "call" && activity.deal_id && result.status !== "open") {
      await applyCallOutcomeAutomation(activity, result, user?.id);
    }

    // ── Meeting outcome → post-meeting automation ──
    if (activity.activity_type === "meeting" && activity.deal_id && result.status === "done" && result.outcome === "held") {
      await applyMeetingOutcomeAutomation(activity, user?.id);
    }

    // ── Confidence update prompt for Negocjacje stage ──
    if (activity.deal_id && result.status === "done" && ["call", "email", "meeting"].includes(activity.activity_type)) {
      try {
        const { data: dealForConf } = await supabase
          .from("deals")
          .select("id, pipeline_stage_id, deal_confidence, client_id")
          .eq("id", activity.deal_id)
          .single();
        if (dealForConf) {
          const { data: stageForConf } = await supabase
            .from("pipeline_stages")
            .select("name")
            .eq("id", dealForConf.pipeline_stage_id ?? "")
            .single();
          if (stageForConf?.name?.toLowerCase().includes("negocjacje")) {
            const { showConfidenceUpdateToast } = await import("@/components/deals/DealConfidencePicker");
            showConfidenceUpdateToast(
              dealForConf.id,
              dealForConf.client_id ?? activity.client_id,
              ((dealForConf as any).deal_confidence as any) || "MEDIUM",
              ACTIVITY_TYPE_LABELS[activity.activity_type] ?? activity.activity_type,
              user?.id,
              onRefresh,
            );
          }
        }
      } catch {}
    }

    onRefresh();
  };

  /** Automation: update pipeline stage after call outcome */
  const applyCallOutcomeAutomation = async (
    activity: ActivityBase,
    result: OutcomeResult,
    userId?: string,
  ) => {
    if (!activity.deal_id) return;

    // Check deal status – skip if lost/won/deferred
    const { data: deal } = await supabase
      .from("deals")
      .select("id, pipeline_id, pipeline_stage_id, stage, is_deferred")
      .eq("id", activity.deal_id)
      .single();

    if (!deal || deal.is_deferred || deal.stage === "won" || deal.stage === "lost") return;

    const outcomeKey = result.outcome;
    const actTypeLabel = ACTIVITY_TYPE_LABELS[activity.activity_type] ?? activity.activity_type;
    const outcomeLabel = outcomeKey ? (OUTCOME_LABELS[outcomeKey] ?? outcomeKey) : "";

    // ── wrong_number → emit post-action for caller to handle
    if (outcomeKey === "wrong_number") {
      if (onPostAction) {
        onPostAction({
          type: "wrong_number_decision",
          activityId: activity.id,
          dealId: activity.deal_id,
          clientId: activity.client_id,
        });
      }
      // Log event regardless
      await logDealEvent({
        dealId: activity.deal_id,
        clientId: activity.client_id ?? undefined,
        eventType: "stage_changed",
        description: `Telefon: błędny numer – oczekuje na decyzję`,
        userId,
        metadata: { outcome: outcomeKey, outcome_label: outcomeLabel, auto: true },
      });
      return;
    }

    // ── connected → advance to "Kontakt / kwalifikacja" (sort_order 2)
    if (outcomeKey === "connected") {
      await moveToStageBySort(deal, 2, userId, activity, outcomeLabel);
      return;
    }

    // ── no_answer / busy / voicemail → stay at "Próby kontaktu", log event
    if (["no_answer", "busy", "voicemail"].includes(outcomeKey ?? "")) {
      await logDealEvent({
        dealId: activity.deal_id,
        clientId: activity.client_id ?? undefined,
        eventType: "stage_changed",
        description: `Telefon: brak kontaktu (${outcomeLabel})`,
        userId,
        metadata: { outcome: outcomeKey, outcome_label: outcomeLabel, stage_unchanged: true, auto: true },
      });
      return;
    }

    // ── callback_scheduled → stay, log event
    if (outcomeKey === "callback_scheduled") {
      await logDealEvent({
        dealId: activity.deal_id,
        clientId: activity.client_id ?? undefined,
        eventType: "stage_changed",
        description: `Telefon: kontakt umówiony później`,
        userId,
        metadata: { outcome: outcomeKey, outcome_label: outcomeLabel, stage_unchanged: true, auto: true },
      });
      return;
    }
  };

  /** Move deal to a pipeline stage by sort_order */
  const moveToStageBySort = async (
    deal: { id: string; pipeline_id: string | null; pipeline_stage_id: string | null },
    targetSortOrder: number,
    userId: string | undefined,
    activity: ActivityBase,
    outcomeLabel: string,
  ) => {
    if (!deal.pipeline_id) return;

    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, name, sort_order")
      .eq("pipeline_id", deal.pipeline_id)
      .order("sort_order");

    const targetStage = (stages ?? []).find(s => s.sort_order === targetSortOrder);
    if (!targetStage) return;

    // Don't move backwards – only advance
    const currentStage = (stages ?? []).find(s => s.id === deal.pipeline_stage_id);
    if (currentStage && currentStage.sort_order >= targetStage.sort_order) return;

    await supabase.from("deals").update({ pipeline_stage_id: targetStage.id } as any).eq("id", deal.id);

    await logDealEvent({
      dealId: deal.id,
      clientId: activity.client_id ?? undefined,
      eventType: "stage_changed",
      description: `Telefon: ${outcomeLabel} → etap ${targetStage.name}`,
      userId,
      metadata: {
        outcome: activity.activity_type === "call" ? outcomeLabel : undefined,
        new_stage_id: targetStage.id,
        new_stage_name: targetStage.name,
        auto: true,
      },
    });

    await logTimelineEvent({
      eventType: "deal_stage_changed",
      title: `Automatyczna zmiana etapu: ${targetStage.name}`,
      description: `Na podstawie wyniku telefonu: ${outcomeLabel}`,
      clientId: activity.client_id,
      dealId: deal.id,
      entityType: "deal",
      entityId: deal.id,
      userId,
      metadata: {
        new_stage_id: targetStage.id,
        new_stage_name: targetStage.name,
        outcome: outcomeLabel,
        auto: true,
      },
    });
  };

  /** Automation: after meeting outcome "held", apply meeting-type-specific automations */
  const applyMeetingOutcomeAutomation = async (activity: ActivityBase, userId?: string) => {
    if (!activity.deal_id) return;
    const meetingType = activity.metadata?.meeting_type;
    if (!meetingType) return;

    const { data: deal } = await supabase
      .from("deals")
      .select("id, pipeline_id, pipeline_stage_id, stage, is_deferred")
      .eq("id", activity.deal_id)
      .single();
    if (!deal || deal.is_deferred || deal.stage === "won" || deal.stage === "lost") return;

    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, name, sort_order")
      .eq("pipeline_id", deal.pipeline_id!)
      .order("sort_order");
    if (!stages) return;
    const currentStage = stages.find(s => s.id === deal.pipeline_stage_id);

    // ── Wizja / pomiary → move to "Oferta do przygotowania" (sort 5) + create offer prep task ──
    if (meetingType === "wizja_pomiary") {
      const targetStage = stages.find(s => s.sort_order === 5);
      if (targetStage && currentStage && currentStage.sort_order < targetStage.sort_order) {
        await supabase.from("deals").update({ pipeline_stage_id: targetStage.id } as any).eq("id", deal.id);
        const stageDesc = `Wizja/pomiary odbyła się → ${targetStage.name}`;
        await logDealEvent({ dealId: deal.id, clientId: activity.client_id ?? undefined, eventType: "stage_changed", description: stageDesc, userId, metadata: { old_stage: currentStage.name, new_stage: targetStage.name, trigger: "wizja_pomiary", auto: true } });
        await logTimelineEvent({ eventType: "deal_stage_changed", title: `Automatyczna zmiana etapu: ${targetStage.name}`, description: stageDesc, clientId: activity.client_id, dealId: deal.id, entityType: "deal", entityId: deal.id, userId, metadata: { new_stage_id: targetStage.id, new_stage_name: targetStage.name, trigger: "wizja_pomiary", auto: true } });
      }

      // Create offer prep task
      const offerDate = toLocalDateStr(addBusinessDays(new Date(), 2));
      await supabase.from("activities").insert({
        title: "Przygotuj ofertę",
        activity_type: "task" as any,
        due_date: offerDate,
        due_time: "09:00",
        priority: "medium",
        client_id: activity.client_id,
        deal_id: activity.deal_id,
        created_by: userId,
        status: "open",
        scope: "company",
        assignee_type: "group",
        assignee_group_id: "e86f9691-64ea-483e-bad6-bae068e48109", // Handlowcy
        metadata: { task_kind: "OFFER_PREP", task_kind_label: "Przygotuj ofertę", auto_from: "wizja_pomiary" },
      } as any);

      const taskDesc = `Wizja/pomiary odbyła się → zadanie Przygotuj ofertę (termin: ${offerDate} 09:00, Handlowcy)`;
      await logTimelineEvent({ eventType: "activity_created", title: "Automatyczne zadanie: Przygotuj ofertę", description: taskDesc, clientId: activity.client_id, dealId: deal.id, entityType: "activity", userId, metadata: { task_kind: "OFFER_PREP", trigger: "wizja_pomiary", auto: true } });

      toast({ title: "Wizja/pomiary zakończona", description: `Przeniesiono do: ${targetStage?.name ?? "Oferta do przygotowania"} + zadanie Przygotuj ofertę` });
      return;
    }

    // ── Pomiar dodatkowy → emit post-action for modal ──
    if (meetingType === "pomiar_dodatkowy") {
      if (onPostAction) {
        onPostAction({
          type: "measurement_offer_prompt",
          activityId: activity.id,
          dealId: activity.deal_id!,
          clientId: activity.client_id,
        });
      }
      return;
    }
  };

  /** Apply email outcome from EmailOutcomeModal */
  const applyEmailOutcome = async (activity: ActivityBase, result: {
    sendResult?: string;
    emailType: string;
    emailPurpose: string;
    subject: string;
    note?: string;
    createFollowUp: boolean;
    followUpType?: string;
    followUpDate?: string;
    followUpTime?: string;
    rescheduleDate?: string;
    rescheduleTime?: string;
  }) => {
    const sendResult = result.sendResult || "sent";

    // Handle "not_sent" → reschedule instead of closing
    if (sendResult === "not_sent") {
      await supabase.from("activities").update({
        due_date: result.rescheduleDate || null,
        due_time: result.rescheduleTime || null,
        reschedule_reason: "not_sent",
        reschedule_note: result.note ?? null,
      } as any).eq("id", activity.id);

      await logTimelineEvent({
        eventType: "activity_updated",
        title: `Przełożono: ${activity.title}`,
        description: `Nie wysłano – przełożono na ${result.rescheduleDate} ${result.rescheduleTime ?? ""}`,
        clientId: activity.client_id,
        dealId: activity.deal_id,
        entityType: "activity",
        entityId: activity.id,
        userId: user?.id,
        metadata: { send_result: "not_sent", new_date: result.rescheduleDate, new_time: result.rescheduleTime },
      });

      if (result.note) {
        await logTimelineEvent({
          eventType: "note_added",
          title: `Notatka: ${activity.title}`,
          description: result.note,
          clientId: activity.client_id,
          dealId: activity.deal_id,
          entityType: "activity",
          entityId: activity.id,
          userId: user?.id,
        });
      }

      toast({ title: "Przełożono e-mail", description: `Nowy termin: ${result.rescheduleDate}` });
      onRefresh();
      return;
    }

    // Handle "failed" → mark done with failed outcome
    const outcome = sendResult === "failed" ? "failed" : "sent";
    const outcomeLabel = sendResult === "failed" ? "Błąd / niedostarczony" : "Wysłano";

    // Mark activity as done
    await supabase.from("activities").update({
      status: "done",
      is_done: true,
      outcome,
      outcome_note: result.note ?? null,
      completed_at: new Date().toISOString(),
    } as any).eq("id", activity.id);

    const desc = `E-mail: ${outcomeLabel}${result.note ? ` · ${result.note}` : ""}`;

    // Log timeline event
    await logTimelineEvent({
      eventType: "activity_completed",
      title: `Wykonano: ${activity.title}`,
      description: desc,
      clientId: activity.client_id,
      dealId: activity.deal_id,
      entityType: "activity",
      entityId: activity.id,
      userId: user?.id,
      metadata: {
        activity_type: "email",
        activity_type_label: "E-mail",
        outcome,
        send_result: sendResult,
        note: result.note,
      },
    });

    // Mirror note to history
    if (result.note) {
      await logTimelineEvent({
        eventType: "note_added",
        title: `Notatka: ${activity.title}`,
        description: result.note,
        clientId: activity.client_id,
        dealId: activity.deal_id,
        entityType: "activity",
        entityId: activity.id,
        userId: user?.id,
      });
    }

    // Log deal event if deal connected
    if (activity.deal_id) {
      await logDealEvent({
        dealId: activity.deal_id,
        clientId: activity.client_id ?? undefined,
        eventType: "comment_added",
        description: desc,
        userId: user?.id,
        metadata: { send_result: sendResult },
      });
    }

    // Create follow-up if requested
    if (result.createFollowUp && result.followUpDate) {
      const followUpActivityType = result.followUpType === "email" ? "email" : "call";
      const followUpLabel = followUpActivityType === "email" ? "E-mail" : "Telefon";
      await supabase.from("activities").insert({
        title: `Follow-up: ${activity.title}`,
        activity_type: followUpActivityType as any,
        due_date: result.followUpDate,
        due_time: result.followUpTime ?? "10:00",
        priority: activity.priority ?? "medium",
        client_id: activity.client_id,
        deal_id: activity.deal_id,
        assigned_to: activity.assigned_to,
        created_by: user?.id,
        status: "open",
        scope: activity.scope ?? "my",
        description: `Follow-up po e-mailu: ${activity.title}`,
      } as any);

      await logTimelineEvent({
        eventType: "activity_created",
        title: `Zaplanowano follow-up: ${followUpLabel}`,
        description: `Na ${result.followUpDate} o ${result.followUpTime ?? "10:00"}`,
        clientId: activity.client_id,
        dealId: activity.deal_id,
        entityType: "activity",
        userId: user?.id,
        metadata: {
          activity_type: followUpActivityType,
          due_date: result.followUpDate,
          due_time: result.followUpTime,
          is_follow_up: true,
        },
      });

      toast({ title: outcomeLabel, description: `Follow-up zaplanowany na ${result.followUpDate}` });
    } else {
      toast({ title: outcomeLabel });
    }

    onRefresh();
  };

  /** Handle client reaction: log event, close follow-ups, create next-step tasks */
  const applyClientReaction = async (params: {
    dealId: string;
    clientId?: string | null;
    channel: string;
    regarding: string;
    outcome: string;
    note?: string;
    closeFollowUps: boolean;
    nextStep?: {
      activityType: string;
      goal: string;
      dueDate: string;
      dueTime: string;
      assigneeType: "user" | "group" | "company";
      assigneeUserId?: string | null;
      assigneeGroupId?: string | null;
      ccUserIds?: string[];
    };
  }) => {
    try {
      const channelLabel = params.channel;
      const regardingLabel = params.regarding;
      const outcomeLabel = params.outcome;
      const reactionSummary = `${channelLabel}, ${regardingLabel}, ${outcomeLabel}`;

      // ═══ A) Close follow-ups FIRST (to get count for combined log) ═══
      let closedCount = 0;
      if (params.closeFollowUps) {
        const OPEN_STATUSES = ["open", "todo", "scheduled", "pending"];
        const FOLLOWUP_GOAL_IDS = ["42e5d3cc-3cea-4243-b23f-b625c86cf248"];
        const EXCLUDED_TYPES = ["status_change", "file_upload", "system"];

        const [{ data: byTitle }, { data: byGoal }, { data: byTitleBroad }, { data: byType }, { data: byTitleNoHyphen }] = await Promise.all([
          supabase.from("activities").select("id, title, activity_type, status, goal_id")
            .eq("deal_id", params.dealId).ilike("title", "Follow-up:%")
            .in("status", OPEN_STATUSES).not("activity_type", "in", `(${EXCLUDED_TYPES.map(t => `"${t}"`).join(",")})`),
          supabase.from("activities").select("id, title, activity_type, status, goal_id")
            .eq("deal_id", params.dealId).in("goal_id", FOLLOWUP_GOAL_IDS)
            .in("status", OPEN_STATUSES).not("activity_type", "in", `(${EXCLUDED_TYPES.map(t => `"${t}"`).join(",")})`),
          supabase.from("activities").select("id, title, activity_type, status, goal_id")
            .eq("deal_id", params.dealId).ilike("title", "%follow-up%")
            .in("status", OPEN_STATUSES).not("activity_type", "in", `(${EXCLUDED_TYPES.map(t => `"${t}"`).join(",")})`),
          supabase.from("activities").select("id, title, activity_type, status, goal_id")
            .eq("deal_id", params.dealId).eq("activity_type", "follow_up" as any)
            .in("status", OPEN_STATUSES),
          supabase.from("activities").select("id, title, activity_type, status, goal_id")
            .eq("deal_id", params.dealId).ilike("title", "%follow up%")
            .in("status", OPEN_STATUSES).not("activity_type", "in", `(${EXCLUDED_TYPES.map(t => `"${t}"`).join(",")})`),
        ]);

        const allMatches = [...(byTitle ?? []), ...(byGoal ?? []), ...(byTitleBroad ?? []), ...(byType ?? []), ...(byTitleNoHyphen ?? [])];
        const seen = new Set<string>();
        const followUps = allMatches.filter(fu => {
          if (seen.has(fu.id)) return false;
          seen.add(fu.id);
          return true;
        });

        closedCount = followUps.length;

        for (const fu of followUps) {
          const closedNote = `Zamknięte przez Reakcję klienta (kanał: ${channelLabel}, dotyczy: ${regardingLabel}, wynik: ${outcomeLabel})`;

          await supabase.from("activities").update({
            status: "done",
            is_done: true,
            outcome: "closed_by_reaction",
            outcome_note: closedNote,
            completed_at: new Date().toISOString(),
          } as any).eq("id", fu.id);

          await logTimelineEvent({
            eventType: "activity_completed",
            title: `Zamknięto follow-up: ${fu.title}`,
            description: closedNote,
            clientId: params.clientId,
            dealId: params.dealId,
            entityType: "activity",
            entityId: fu.id,
            userId: user?.id,
            metadata: { auto_closed: true, closed_by_reaction: true, activity_type_label: "Follow-up" },
          });
        }

        if (closedCount > 0) {
          toast({ title: `Zamknięto follow-upy: ${closedCount} szt.` });
        }
      }

      // ═══ B) Log ONE combined reaction event (with follow-up count if any) ═══
      let desc = `Reakcja klienta: ${reactionSummary}`;
      if (params.note) desc += ` · ${params.note}`;
      if (closedCount > 0) desc += ` · Zamknięto follow-upy: ${closedCount}`;

      await logTimelineEvent({
        eventType: "note_added",
        title: "Reakcja klienta",
        description: desc,
        clientId: params.clientId,
        dealId: params.dealId,
        entityType: "deal",
        entityId: params.dealId,
        userId: user?.id,
        metadata: {
          source: "client_reaction",
          reaction_channel: channelLabel,
          reaction_regarding: regardingLabel,
          reaction_outcome: outcomeLabel,
          note: params.note,
          closed_followups_count: closedCount > 0 ? closedCount : undefined,
        },
      });

      await logDealEvent({
        dealId: params.dealId,
        clientId: params.clientId ?? undefined,
        eventType: "comment_added",
        description: desc,
        userId: user?.id,
        metadata: {
          channel: params.channel,
          regarding: params.regarding,
          outcome: params.outcome,
          closed_followups_count: closedCount > 0 ? closedCount : undefined,
        },
      });

      // ═══ B) Create next-step task if specified ═══
      if (params.nextStep) {
        const ns = params.nextStep;
        const actTypeLabel = { call: "Telefon", meeting: "Spotkanie", email: "E-mail", task: "Zadanie" }[ns.activityType] ?? ns.activityType;
        const taskTitle = `${ns.goal} (po reakcji klienta)`;

        const insertData: Record<string, any> = {
          title: taskTitle,
          activity_type: ns.activityType,
          due_date: ns.dueDate,
          due_time: ns.dueTime,
          priority: "medium",
          client_id: params.clientId,
          deal_id: params.dealId,
          created_by: user?.id,
          status: "open",
          scope: ns.assigneeType === "company" ? "company" : "my",
          assignee_type: ns.assigneeType,
          assignee_group_id: ns.assigneeGroupId ?? null,
          assignee_user_id: ns.assigneeType === "user" ? ns.assigneeUserId : null,
          assigned_to: ns.assigneeType === "user" ? ns.assigneeUserId : null,
          metadata: ns.ccUserIds && ns.ccUserIds.length > 0 ? { cc_user_ids: ns.ccUserIds } : {},
        };

        const { error: insertErr } = await supabase.from("activities").insert(insertData as any);
        if (insertErr) {
          console.error("Client reaction – next step insert error:", insertErr);
          toast({ title: "Błąd tworzenia zadania", description: insertErr.message, variant: "destructive" });
          onRefresh();
          return;
        }

        // Set new_offer_in_progress if outcome is "Chce zmian" / "kolejna oferta"
        const outcomeLower = (params.outcome || "").toLowerCase();
        if (params.dealId && (outcomeLower.includes("chce zmian") || outcomeLower.includes("kolejna oferta"))) {
          await supabase.from("deals").update({ new_offer_in_progress: true } as any).eq("id", params.dealId);
        }

        await logTimelineEvent({
          eventType: "activity_created",
          title: `Utworzono zadanie po reakcji klienta: ${taskTitle}`,
          description: `${actTypeLabel} na ${ns.dueDate} o ${ns.dueTime}`,
          clientId: params.clientId,
          dealId: params.dealId,
          entityType: "activity",
          userId: user?.id,
          metadata: {
            auto: false,
            trigger: "client_reaction_next_step",
            activity_type: ns.activityType,
            goal: ns.goal,
            cc_user_ids: ns.ccUserIds && ns.ccUserIds.length > 0 ? ns.ccUserIds : undefined,
          },
        });

        toast({ title: "Reakcja zapisana", description: `Utworzono zadanie: ${taskTitle}` });
      } else {
        toast({ title: "Reakcja klienta zapisana" });
      }

      // ═══ C) Confidence update prompt for Negocjacje ═══
      try {
        const { data: dealForConf } = await supabase
          .from("deals")
          .select("id, pipeline_stage_id, deal_confidence, client_id")
          .eq("id", params.dealId)
          .single();
        if (dealForConf) {
          const { data: stageForConf } = await supabase
            .from("pipeline_stages")
            .select("name")
            .eq("id", dealForConf.pipeline_stage_id ?? "")
            .single();
          if (stageForConf?.name?.toLowerCase().includes("negocjacje")) {
            const { showConfidenceUpdateToast } = await import("@/components/deals/DealConfidencePicker");
            showConfidenceUpdateToast(
              dealForConf.id,
              dealForConf.client_id ?? params.clientId,
              ((dealForConf as any).deal_confidence as any) || "MEDIUM",
              "Reakcja klienta",
              user?.id,
              onRefresh,
            );
          }
        }
      } catch {}

      // ═══ D) Force UI refresh ═══
      onRefresh();
    } catch (err: any) {
      console.error("applyClientReaction error:", err);
      toast({ title: "Błąd reakcji klienta", description: err?.message ?? "Nieznany błąd", variant: "destructive" });
      onRefresh();
    }
  };

  return { reopenActivity, markDoneDirect, cancelDirect, applyOutcome, applyEmailOutcome, applyClientReaction };
}
