import React, { useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { createAutoTasks } from "@/utils/stageAutoTasks";
import { runStageAutomation, checkStageBlock, getDealChecklistStatus } from "@/utils/stageAutomation";
import { logDealEvent } from "@/utils/dealEventLogger";
import { getPriorityConfig, priorityDotClass } from "@/utils/priorityConfig";
import { getActivityCfg } from "@/utils/activityConfig";
import { INSTALL_WINDOW_LABELS } from "@/components/deals/ContractSignedModal";
import { Card, CardContent } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Plus, User, Calendar, Trophy, XCircle, Clock, Phone, Mail, MapPin, LayoutGrid, List, ArrowUp, ArrowDown, ArrowUpDown, Bell, ClipboardCheck, ChevronRight, Wrench, Pause, Receipt, Play, Filter, X, Search, CheckCircle2, Package, Landmark } from "lucide-react";
import { Dialog as FullDialog, DialogContent as FullDialogContent, DialogHeader as FullDialogHeader, DialogTitle as FullDialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/hooks/use-toast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import DealDetailDialog from "@/components/deals/DealDetailDialog";
import NewDealDialog, { PaymentTypeBadges } from "@/components/deals/NewDealDialog";
import QuickFilters, { applyFilters, type FilterCondition, type FilterFieldDef } from "@/components/deals/QuickFilters";
import StageChangeConfirmModal, { type StageChangeMode } from "@/components/deals/StageChangeConfirmModal";
import ContractsSignedKPI from "@/components/deals/ContractsSignedKPI";
import { OnHoldModal, ReadyToInvoiceModal } from "@/components/deals/RealizationStatusModals";
import ProcurementModal, { getStatusConfig } from "@/components/deals/ProcurementModal";
import InstallWindowConfirmModal from "@/components/deals/InstallWindowConfirmModal";
import SettlementChecklistModal from "@/components/deals/SettlementChecklistModal";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useUserRole } from "@/hooks/useUserRole";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { syncProcurementItems } from "@/utils/procurementSync";

const SCOPE_LABELS: Record<string, string> = {
  heat_source: "Pompa ciepła / Kocioł",
  windows: "Okna",
  doors: "Drzwi",
  hrv: "Rekuperacja",
  plumbing: "Hydraulika",
  thermomodernization: "Termomodernizacja",
  other: "Inne",
};

interface PipelineStage {
  id: string;
  name: string;
  sort_order: number;
  color: string;
  is_win: boolean;
  is_loss: boolean;
}

interface Deal {
  id: string;
  title: string;
  stage: string;
  scope_type: string;
  scope_types: string[] | null;
  value: number | null;
  next_action: string | null;
  next_action_date: string | null;
  pipeline_stage_id: string | null;
  created_at: string;
  clients: { id: string; name: string; address: string | null; city: string | null; postal_code: string | null } | null;
  is_deferred?: boolean;
  deferred_until?: string | null;
  deferred_reason?: string | null;
  payment_type?: any[] | null;
  planned_install_window?: string | null;
  planned_install_from?: string | null;
  planned_install_to?: string | null;
  realization_priority?: string | null;
  planned_install_note?: string | null;
  install_window_confirmed?: boolean;
}

interface ScopeTypeDef {
  id: string;
  name: string;
  color: string;
}

export default function Pipeline() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "realizacja" ? "realizacja" : searchParams.get("tab") === "dotacje" ? "dotacje" : "sprzedaz";
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const { canAccessRestrictedStages } = useUserRole();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [stages, setStages] = useState<PipelineStage[]>([]);
  const [newDealOpen, setNewDealOpen] = useState(false);
  const [detailDealId, setDetailDealId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const touchDragRef = useRef<{ dealId: string; clone: HTMLElement | null; hasMoved: boolean; startX: number; startY: number } | null>(null);
  const kanbanRef = useRef<HTMLDivElement | null>(null);
  const requestMoveRef = useRef<(dealId: string, stageId: string) => void>(() => {});
  const [wonDealsItems, setWonDealsItems] = useState<Record<string, any[]>>({});
  const [lostDealsItems, setLostDealsItems] = useState<Record<string, any[]>>({});
  const [deferredDealsItems, setDeferredDealsItems] = useState<Record<string, any[]>>({});
  const [scopeTypeDefs, setScopeTypeDefs] = useState<ScopeTypeDef[]>([]);
  const [cardFieldDefs, setCardFieldDefs] = useState<{ id: string; name: string; field_type: string }[]>([]);
  const [cardFieldValues, setCardFieldValues] = useState<Record<string, Record<string, string>>>({});
  const [dealContacts, setDealContacts] = useState<Record<string, { phones: string[]; emails: string[] }>>({});
  const [overdueDeals, setOverdueDeals] = useState<Set<string>>(new Set());
  const [checklistStatuses, setChecklistStatuses] = useState<Record<string, { total: number; checked: number; checklistId: string }>>({});
  const [procurementSummary, setProcurementSummary] = useState<Record<string, { total: number; available: number; items: any[] }>>({});
  const [procurementModalDealId, setProcurementModalDealId] = useState<string | null>(null);
  const [installConfirmModal, setInstallConfirmModal] = useState<{ dealId: string; nextStageId: string; from: string | null; to: string | null } | null>(null);
  const [dealNextActivity, setDealNextActivity] = useState<Record<string, { activity_type: string; title: string; due_date: string | null; due_time: string | null; priority: string | null; goal_label?: string; assignee_user_id?: string | null }>>({});
  const [dealAcceptedTotal, setDealAcceptedTotal] = useState<Record<string, number>>({});
  const [kanbanQuickFilter, setKanbanQuickFilter] = useState<"all" | "mine" | "overdue">("all");
  const [highlightedStageId, setHighlightedStageId] = useState<string | null>(null);
  const columnRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Dotacje board state
  const [subsidyCases, setSubsidyCases] = useState<any[]>([]);
  const [subsidyWopCounts, setSubsidyWopCounts] = useState<Record<string, { total: number; current: number; currentStatus: string }>>({});
  const [dotacjeDeals, setDotacjeDeals] = useState<any[]>([]);
  // Realization status filter (only for realizacja tab)
  const [realizationFilter, setRealizationFilter] = useState<"all" | "active" | "on_hold" | "ready_to_invoice" | "completed">("all");
  const ZAKONCZONE_STAGE_ID = "0eb8913f-80dc-4dbc-aa64-8c4e2ca1241f";
  const MONTAZ_W_TOKU_STAGE_NAME = "Montaż w toku";
  const DO_ROZLICZENIA_STAGE_NAME = "Do rozliczenia";
  const [completedModalOpen, setCompletedModalOpen] = useState(false);
  const [completedModalSearch, setCompletedModalSearch] = useState("");
  const [completedModalPage, setCompletedModalPage] = useState(0);
  const [fullPanelStatus, setFullPanelStatus] = useState<"on_hold" | "ready_to_invoice" | null>(null);
  const [fullPanelPage, setFullPanelPage] = useState(0);
  const [fullPanelSearch, setFullPanelSearch] = useState("");
  const FULL_PANEL_PAGE_SIZE = 20;

  // Sales header modals (lost + deferred)
  const [lostModalOpen, setLostModalOpen] = useState(false);
  const [lostModalSearch, setLostModalSearch] = useState("");
  const [lostModalPage, setLostModalPage] = useState(0);
  const [deferredModalOpen, setDeferredModalOpen] = useState(false);
  const [deferredModalSearch, setDeferredModalSearch] = useState("");
  const [deferredModalPage, setDeferredModalPage] = useState(0);
  const [onHoldModalOpen, setOnHoldModalOpen] = useState(false);
  const [readyToInvoiceModalOpen, setReadyToInvoiceModalOpen] = useState(false);
  const [realizationActionDealId, setRealizationActionDealId] = useState<string | null>(null);
  const [zakonczConfirmDealId, setZakonczConfirmDealId] = useState<string | null>(null);
  const [settlementModalDealId, setSettlementModalDealId] = useState<string | null>(null);
  const [settlementModalMode, setSettlementModalMode] = useState<"rozlicz" | "zakoncz">("rozlicz");

  // View mode & quick filters
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [filterConditions, setFilterConditions] = useState<FilterCondition[]>([]);

  // Sorting
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const SortIcon = ({ col }: { col: string }) => {
    if (sortKey !== col) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-30" />;
    return sortDir === "asc" ? <ArrowUp className="h-3 w-3 ml-1" /> : <ArrowDown className="h-3 w-3 ml-1" />;
  };

  // Lost reason dialog
  const [lostDialogOpen, setLostDialogOpen] = useState(false);
  const [lostDealId, setLostDealId] = useState<string | null>(null);
  const [lostStageId, setLostStageId] = useState<string | null>(null);
  const [lostReasons, setLostReasons] = useState<{ id: string; name: string }[]>([]);
  const [selectedLostReasons, setSelectedLostReasons] = useState<string[]>([]);
  const [lostNote, setLostNote] = useState("");

  const SALES_PIPELINE_ID = "00000000-0000-0000-0000-000000000001";
  const REALIZACJA_PIPELINE_ID = "00000000-0000-0000-0000-000000000002";
  const PIPELINE_ID = activeTab === "realizacja" ? REALIZACJA_PIPELINE_ID : SALES_PIPELINE_ID;

  const loadStages = async () => {
    const { data } = await supabase
      .from("pipeline_stages")
      .select("*")
      .eq("pipeline_id", PIPELINE_ID)
      .order("sort_order");
    setStages((data as any) ?? []);
  };

  const loadDeals = async () => {
    const [dealsRes, scopeRes] = await Promise.all([
      supabase.from("deals").select("id, title, stage, scope_type, scope_types, value, next_action, next_action_date, pipeline_stage_id, pipeline_id, created_at, clients(id, name, address, city, postal_code), is_deferred, deferred_until, deferred_reason, payment_type, planned_install_window, planned_install_from, planned_install_to, realization_priority, planned_install_note, install_window_confirmed, realization_status, on_hold_reason, on_hold_until, on_hold_note, ready_to_invoice_note, deal_confidence, new_offer_in_progress" as any).eq("pipeline_id", PIPELINE_ID).order("created_at", { ascending: false }),
      supabase.from("scope_type_definitions").select("*").eq("is_active", true).order("sort_order"),
    ]);
    const allDeals = (dealsRes.data as any) ?? [];
    setDeals(allDeals);
    setScopeTypeDefs((scopeRes.data as any) ?? []);

    // Load custom field definitions with show_on_card = true
    const { data: fieldDefs } = await supabase
      .from("deal_custom_field_definitions")
      .select("id, name, field_type")
      .eq("is_active", true)
      .eq("show_on_card", true)
      .order("sort_order");
    setCardFieldDefs((fieldDefs as any) ?? []);

    // Load custom field values for all deals
    const dealIds = allDeals.map((d: any) => d.id);
    if (dealIds.length > 0 && (fieldDefs ?? []).length > 0) {
      const fieldIds = (fieldDefs ?? []).map((f: any) => f.id);
      const { data: vals } = await supabase
        .from("deal_custom_field_values")
        .select("deal_id, field_id, value")
        .in("deal_id", dealIds)
        .in("field_id", fieldIds);
      const grouped: Record<string, Record<string, string>> = {};
      (vals ?? []).forEach((v: any) => {
        if (!grouped[v.deal_id]) grouped[v.deal_id] = {};
        if (v.value) grouped[v.deal_id][v.field_id] = v.value;
      });
      setCardFieldValues(grouped);
    } else {
      setCardFieldValues({});
    }

    // Load contact phones & emails for all client IDs
    const clientIds = [...new Set(allDeals.map((d: any) => d.clients?.id).filter(Boolean))];
    if (clientIds.length > 0) {
      const { data: contacts } = await supabase.from("contacts").select("id, client_id").in("client_id", clientIds as string[]);
      if (contacts && contacts.length > 0) {
        const cIds = contacts.map((c: any) => c.id);
        const [pRes, eRes] = await Promise.all([
          supabase.from("contact_phones").select("contact_id, phone").in("contact_id", cIds),
          supabase.from("contact_emails").select("contact_id, email").in("contact_id", cIds),
        ]);
        const contactToClient: Record<string, string> = {};
        contacts.forEach((c: any) => { contactToClient[c.id] = c.client_id; });
        const result: Record<string, { phones: string[]; emails: string[] }> = {};
        (pRes.data ?? []).forEach((p: any) => {
          const cid = contactToClient[p.contact_id];
          if (!cid) return;
          // Map client_id to deal_ids
          allDeals.filter((d: any) => d.clients?.id === cid).forEach((d: any) => {
            if (!result[d.id]) result[d.id] = { phones: [], emails: [] };
            if (!result[d.id].phones.includes(p.phone)) result[d.id].phones.push(p.phone);
          });
        });
        (eRes.data ?? []).forEach((e: any) => {
          const cid = contactToClient[e.contact_id];
          if (!cid) return;
          allDeals.filter((d: any) => d.clients?.id === cid).forEach((d: any) => {
            if (!result[d.id]) result[d.id] = { phones: [], emails: [] };
            if (!result[d.id].emails.includes(e.email)) result[d.id].emails.push(e.email);
          });
        });
        setDealContacts(result);
      }
    }

    // Auto-restore deferred deals past their date
    const now = new Date();
    const expiredDeferred = allDeals.filter((d: any) => d.is_deferred && d.deferred_until && new Date(d.deferred_until) <= now);
    if (expiredDeferred.length > 0) {
      const { data: stagesData } = await supabase.from("pipeline_stages").select("*").eq("pipeline_id", PIPELINE_ID).order("sort_order");
      const allStages = ((stagesData as any) ?? []);
      const firstStage = allStages.find((s: any) => !s.is_win && !s.is_loss);
      const lossStage = allStages.find((s: any) => s.is_loss);

      for (const d of expiredDeferred) {
        // Do not contact → move to Przegrane
        if ((d as any).do_not_contact && lossStage) {
          await supabase.from("deals").update({
            is_deferred: false, deferred_until: null, deferred_reason: null,
            do_not_contact: false, do_not_contact_until: null, deferred_from_stage_id: null,
            pipeline_stage_id: lossStage.id, lost_reason: "Brak kontaktu / Nie kontaktować",
          } as any).eq("id", d.id);
          await logDealEvent({ dealId: d.id, clientId: d.clients?.id, eventType: "stage_changed", description: "Nie kontaktować → Przegrane", userId: user?.id });
          continue;
        }

        // Normal return: check 90-day rule
        const deferredAt = (d as any).deferred_until ? new Date((d as any).deferred_until) : now;
        const deferredFromStageId = (d as any).deferred_from_stage_id;
        const daysDiff = Math.round((deferredAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        // If deferred_until was >= 90 days from creation (already elapsed), use first stage
        // We check: was the deferral period >= 90 days? Approximate: deferred_until - created_at
        const createdAt = new Date(d.created_at);
        const deferralDays = Math.round((deferredAt.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));
        const returnStageId = deferralDays >= 90 ? firstStage?.id : (deferredFromStageId || firstStage?.id);

        await supabase.from("deals").update({
          is_deferred: false, deferred_until: null, deferred_reason: null,
          do_not_contact: false, do_not_contact_until: null, deferred_from_stage_id: null,
          pipeline_stage_id: returnStageId,
        } as any).eq("id", d.id);

        // Create phone task "Kontakt po przerwie (Na później)"
        const tom = new Date();
        tom.setDate(tom.getDate() + 1);
        if (tom.getDay() === 0) tom.setDate(tom.getDate() + 1); // skip Sunday
        const dueDate = `${tom.getFullYear()}-${String(tom.getMonth() + 1).padStart(2, "0")}-${String(tom.getDate()).padStart(2, "0")}`;
        await supabase.from("activities").insert({
          deal_id: d.id,
          client_id: d.clients?.id || null,
          activity_type: "call" as any,
          title: "Kontakt po przerwie (Na później)",
          due_date: dueDate,
          due_time: "10:00",
          priority: "medium",
          assignee_type: "group",
          assignee_group_id: "e86f9691-64ea-483e-bad6-bae068e48109",
          scope: "company",
          status: "open",
          created_by: user?.id,
        } as any);

        await logDealEvent({ dealId: d.id, clientId: d.clients?.id, eventType: "stage_changed" as any, description: "Powrót z Na później → utworzono telefon Kontakt po przerwie", userId: user?.id });
      }

      const { data: refreshed } = await supabase.from("deals").select("id, title, stage, scope_type, scope_types, value, next_action, next_action_date, pipeline_stage_id, pipeline_id, created_at, clients(id, name, address, city, postal_code), is_deferred, deferred_until, deferred_reason, payment_type, planned_install_window, planned_install_from, planned_install_to, realization_priority, planned_install_note, install_window_confirmed, deal_confidence, new_offer_in_progress" as any).eq("pipeline_id", PIPELINE_ID).order("created_at", { ascending: false });
      setDeals((refreshed as any) ?? []);
    }

    // Load overdue activities per deal
    if (dealIds.length > 0) {
      const todayKey = new Date().toISOString().split("T")[0];
      const { data: overdueActs } = await supabase
        .from("activities")
        .select("deal_id")
        .in("deal_id", dealIds)
        .eq("status", "open")
        .not("activity_type", "in", '("status_change","file_upload","system")')
        .lt("due_date", todayKey);
      const overdueSet = new Set<string>((overdueActs ?? []).map((a: any) => a.deal_id).filter(Boolean));
      setOverdueDeals(overdueSet);
    }

    // Load checklist statuses for all deals — use checklist_runs (the system users actually interact with)
    if (dealIds.length > 0) {
      const { data: runs } = await supabase
        .from("checklist_runs")
        .select("id, deal_id, status")
        .in("deal_id", dealIds);
      if (runs && runs.length > 0) {
        const runIds = runs.map((r: any) => r.id);
        const { data: allItems } = await supabase
          .from("checklist_run_items")
          .select("run_id, status, is_required")
          .in("run_id", runIds);
        const statusMap: Record<string, { total: number; checked: number; checklistId: string }> = {};
        for (const run of runs) {
          const items = (allItems ?? []).filter((i: any) => i.run_id === run.id);
          const dealIdForRun = (run as any).deal_id;
          // Only keep the latest run per deal (last one wins)
          const requiredItems = items.filter((i: any) => i.is_required);
          const doneItems = requiredItems.filter((i: any) => ["received", "verified", "not_applicable"].includes(i.status));
          statusMap[dealIdForRun] = {
            total: requiredItems.length,
            checked: doneItems.length,
            checklistId: run.id,
          };
        }
        setChecklistStatuses(statusMap);
      } else {
        setChecklistStatuses({});
      }
    }

    // Load procurement summaries for realizacja
    if (activeTab === "realizacja" && dealIds.length > 0) {
      const { data: procItems } = await supabase
        .from("procurement_items")
        .select("*")
        .in("deal_id", dealIds)
        .eq("is_active", true)
        .order("created_at");
      const procMap: Record<string, { total: number; available: number; items: any[] }> = {};
      (procItems ?? []).forEach((item: any) => {
        if (!procMap[item.deal_id]) procMap[item.deal_id] = { total: 0, available: 0, items: [] };
        procMap[item.deal_id].total++;
        if (item.status === "dostepne" || item.status === "nie_dotyczy") procMap[item.deal_id].available++;
        procMap[item.deal_id].items.push(item);
      });
      setProcurementSummary(procMap);
    } else {
      setProcurementSummary({});
    }

    // Load next open activity per deal (for card display)
    if (dealIds.length > 0) {
      const { data: nextActs } = await supabase
        .from("activities")
        .select("deal_id, activity_type, title, due_date, due_time, priority, goal_id, assignee_user_id")
        .in("deal_id", dealIds)
        .eq("status", "open")
        .not("activity_type", "in", '("status_change","file_upload","system")')
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("due_time", { ascending: true, nullsFirst: false });
      
      // Load goal labels
      const goalIds = [...new Set((nextActs ?? []).map((a: any) => a.goal_id).filter(Boolean))];
      let goalMap: Record<string, string> = {};
      if (goalIds.length > 0) {
        const { data: goals } = await supabase.from("activity_goal_definitions").select("id, label").in("id", goalIds);
        (goals ?? []).forEach((g: any) => { goalMap[g.id] = g.label; });
      }

      const nextMap: Record<string, any> = {};
      (nextActs ?? []).forEach((a: any) => {
        if (!nextMap[a.deal_id]) {
          nextMap[a.deal_id] = {
            activity_type: a.activity_type,
            title: a.title,
            due_date: a.due_date,
            due_time: a.due_time,
            priority: a.priority,
            goal_label: a.goal_id ? goalMap[a.goal_id] : undefined,
            assignee_user_id: a.assignee_user_id,
          };
        }
      });
      setDealNextActivity(nextMap);
    }

    // Load accepted offers total net per deal (for sales cards)
    if (activeTab === "sprzedaz" && dealIds.length > 0) {
      const { data: acceptedOffers } = await supabase
        .from("offers")
        .select("deal_id, total_net")
        .in("deal_id", dealIds)
        .eq("status", "accepted");
      const totals: Record<string, number> = {};
      (acceptedOffers ?? []).forEach((o: any) => {
        if (!totals[o.deal_id]) totals[o.deal_id] = 0;
        totals[o.deal_id] += Number(o.total_net) || 0;
      });
      setDealAcceptedTotal(totals);
    }
  };

  const loadLostReasons = async () => {
    const { data } = await supabase.from("lost_reasons").select("id, name").eq("is_active", true).order("sort_order");
    setLostReasons((data as any) ?? []);
  };

  const loadDotacjeData = async () => {
    // Load all subsidy cases with deal data
    const { data: cases } = await supabase
      .from("subsidy_cases")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });
    setSubsidyCases(cases ?? []);

    const caseIds = (cases ?? []).map((c: any) => c.id);
    const dealIds = (cases ?? []).map((c: any) => c.deal_id);

    // Load deals for these cases
    if (dealIds.length > 0) {
      const { data: dealsData } = await supabase
        .from("deals")
        .select("id, title, stage, scope_type, scope_types, value, created_at, clients(id, name, address, city, postal_code), payment_type, realization_enabled" as any)
        .in("id", dealIds);
      setDotacjeDeals(dealsData ?? []);
    } else {
      setDotacjeDeals([]);
    }

    // Load WOP counts per case
    if (caseIds.length > 0) {
      const { data: wops } = await supabase
        .from("subsidy_wops")
        .select("case_id, wop_no, status")
        .in("case_id", caseIds)
        .eq("is_active", true)
        .order("wop_no");
      const wopMap: Record<string, { total: number; current: number; currentStatus: string }> = {};
      (wops ?? []).forEach((w: any) => {
        if (!wopMap[w.case_id]) wopMap[w.case_id] = { total: 0, current: 0, currentStatus: "" };
        wopMap[w.case_id].total++;
        if (w.status !== "ROZLICZONY") {
          if (wopMap[w.case_id].current === 0 || w.wop_no < wopMap[w.case_id].current) {
            wopMap[w.case_id].current = w.wop_no;
            wopMap[w.case_id].currentStatus = w.status;
          }
        }
      });
      setSubsidyWopCounts(wopMap);
    } else {
      setSubsidyWopCounts({});
    }
  };

  useEffect(() => {
    if (activeTab === "dotacje") {
      loadDotacjeData();
    } else {
      loadStages();
      loadDeals();
    }
    loadLostReasons();
  }, [activeTab]);

  // Native touch drag-and-drop for iOS Safari (React's onTouchMove is passive and can't preventDefault)
  useEffect(() => {
    const container = kanbanRef.current;
    if (!container) return;

    let rafId: number | null = null;
    let currentOverStageId: string | null = null;

    // Directly mutate column backgrounds without React re-renders for smooth dragging
    const setColumnHighlight = (stageId: string | null) => {
      if (stageId === currentOverStageId) return;
      // Remove highlight from previous
      if (currentOverStageId) {
        const prev = container.querySelector(`[data-stage-id="${currentOverStageId}"]`) as HTMLElement | null;
        if (prev) {
          prev.style.backgroundColor = "";
          prev.style.outline = "";
        }
      }
      // Add highlight to new
      if (stageId) {
        const next = container.querySelector(`[data-stage-id="${stageId}"]`) as HTMLElement | null;
        if (next) {
          next.style.backgroundColor = "hsl(var(--primary) / 0.1)";
          next.style.outline = "2px solid hsl(var(--primary) / 0.3)";
        }
      }
      currentOverStageId = stageId;
    };

    const onTouchStart = (e: TouchEvent) => {
      const card = (e.target as HTMLElement).closest("[data-deal-id]") as HTMLElement | null;
      if (!card) return;
      const dealId = card.getAttribute("data-deal-id")!;
      const touch = e.touches[0];
      const rect = card.getBoundingClientRect();
      const clone = card.cloneNode(true) as HTMLElement;
      clone.style.cssText = `position:fixed;top:${rect.top}px;left:${rect.left}px;width:${rect.width}px;opacity:0.8;z-index:9999;pointer-events:none;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.2);will-change:transform;`;
      document.body.appendChild(clone);
      touchDragRef.current = { dealId, clone, hasMoved: false, startX: touch.clientX, startY: touch.clientY };
      // Visually dim original card via direct DOM (no re-render)
      card.style.opacity = "0.35";
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchDragRef.current) return;
      e.preventDefault();
      const touch = e.touches[0];
      const dx = Math.abs(touch.clientX - touchDragRef.current.startX);
      const dy = Math.abs(touch.clientY - touchDragRef.current.startY);
      if (dx > 4 || dy > 4) touchDragRef.current.hasMoved = true;

      // Move clone via transform (GPU-accelerated, no layout)
      const clone = touchDragRef.current.clone;
      if (clone) {
        clone.style.top = `${touch.clientY - 40}px`;
        clone.style.left = `${touch.clientX - 100}px`;
      }

      // Throttle column-highlight detection to one per animation frame
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!touchDragRef.current) return;
        const el = document.elementFromPoint(touch.clientX, touch.clientY);
        const col = el?.closest("[data-stage-id]");
        setColumnHighlight(col ? col.getAttribute("data-stage-id") : null);
      });
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!touchDragRef.current) return;
      e.preventDefault();
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      const touch = e.changedTouches[0];
      const { dealId, clone, hasMoved } = touchDragRef.current;

      // Restore original card opacity
      const original = container.querySelector(`[data-deal-id="${dealId}"]`) as HTMLElement | null;
      if (original) original.style.opacity = "";

      if (clone) { try { document.body.removeChild(clone); } catch {} }
      touchDragRef.current = null;
      setColumnHighlight(null);

      if (!hasMoved) {
        setDetailDealId(dealId);
        setDetailOpen(true);
        return;
      }
      const el = document.elementFromPoint(touch.clientX, touch.clientY);
      const col = el?.closest("[data-stage-id]");
      const stageId = col ? col.getAttribute("data-stage-id") : null;
      if (stageId) {
        requestMoveRef.current(dealId, stageId);
      }
    };

    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd, { passive: false });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
    };
  }, [kanbanRef.current, stages]);

  // Stage block dialog state
  const [stageBlockDialog, setStageBlockDialog] = useState<{ open: boolean; dealId: string; stageId: string; hasOffers: boolean }>({ open: false, dealId: "", stageId: "", hasOffers: false });
  const [checklistBlockDialog, setChecklistBlockDialog] = useState<{ open: boolean; dealId: string; stageId: string; message: string }>({ open: false, dealId: "", stageId: "", message: "" });
  const [archiveOffersDialog, setArchiveOffersDialog] = useState<{ open: boolean; dealId: string; stageId: string; offerCount: number }>({ open: false, dealId: "", stageId: "", offerCount: 0 });

  // Stage change confirmation modal state
  const RESTRICTED_STAGE_NAMES = ["Wstępna akceptacja", "Gotowy do podpisania"];
  const [stageConfirmModal, setStageConfirmModal] = useState<{ open: boolean; dealId: string; stageId: string; fromName: string; toName: string; hasAutomations: boolean }>({ open: false, dealId: "", stageId: "", fromName: "", toName: "", hasAutomations: false });
  const [stageAutomationsCache, setStageAutomationsCache] = useState<Record<string, boolean>>({});

  // Load which stages have automations
  useEffect(() => {
    const loadAutoCache = async () => {
      const { data } = await supabase.from("stage_automation_config").select("stage_id").eq("enabled", true);
      const cache: Record<string, boolean> = {};
      (data ?? []).forEach((r: any) => { cache[r.stage_id] = true; });
      setStageAutomationsCache(cache);
    };
    loadAutoCache();
  }, []);

  const requestMove = async (dealId: string, stageId: string) => {
    const toStage = stages.find(s => s.id === stageId);
    if (toStage?.is_loss) {
      setLostDealId(dealId);
      setLostStageId(stageId);
      setSelectedLostReasons([]);
      setLostNote("");
      setLostDialogOpen(true);
      return;
    }

    // Role restriction: "Wstępna akceptacja" and "Gotowy do podpisania" require Manager/Admin
    if (RESTRICTED_STAGE_NAMES.includes(toStage?.name ?? "") && !canAccessRestrictedStages) {
      toast({ title: "Brak uprawnień", description: `Przeniesienie do etapu "${toStage?.name}" wymaga roli Kierownika lub Administratora.`, variant: "destructive" });
      return;
    }

    // Checklist blocking
    const blockResult = await checkStageBlock(dealId, stageId);
    if (blockResult.blocked) {
      setChecklistBlockDialog({ open: true, dealId, stageId, message: blockResult.message || "Checklista nie jest ukończona" });
      return;
    }

    // Stage blocking: offer-based guards for sales pipeline stages
    const sortOrder = toStage?.sort_order ?? 0;
    if (sortOrder >= 6 && activeTab === "sprzedaz") {
      const { data: dealOffers } = await supabase.from("offers").select("id, status").eq("deal_id", dealId);
      const offers = (dealOffers ?? []) as { id: string; status: string }[];

      // sort_order >= 6 ("Oferta wysłana" and beyond): need ≥1 offer, all must be sent/in_play/accepted
      if (offers.length === 0) {
        toast({ title: "Brak ofert", description: "Dodaj przynajmniej jedną ofertę przed przeniesieniem do tego etapu.", variant: "destructive" });
        return;
      }
      const allReady = offers.every(o => ["sent", "in_play", "accepted"].includes(o.status));
      if (!allReady) {
        toast({ title: "Oferty nie są gotowe", description: 'Wszystkie oferty muszą mieć status "Wysłane", "W grze" lub "Zaakceptowana".', variant: "destructive" });
        return;
      }

      // sort_order >= 7 ("Negocjacje" and beyond): need ≥1 offer in_play or accepted
      if (sortOrder >= 7) {
        const hasInPlayOrAccepted = offers.some(o => o.status === "in_play" || o.status === "accepted");
        if (!hasInPlayOrAccepted) {
          toast({ title: "Brak oferty w negocjacjach", description: 'Przynajmniej jedna oferta musi mieć status "W grze" lub "Zaakceptowana".', variant: "destructive" });
          return;
        }
      }

      // sort_order >= 8: require accepted offers (existing logic)
      if (sortOrder >= 8) {
        const hasAccepted = offers.some(o => o.status === "accepted");
        if (!hasAccepted) {
          setStageBlockDialog({ open: true, dealId, stageId, hasOffers: offers.length > 0 });
          return;
        }
      }
    }

    // Show confirmation modal for drag&drop
    const deal = deals.find(d => d.id === dealId);
    const fromStage = stages.find(s => s.id === deal?.pipeline_stage_id);
    const hasAutomations = !!stageAutomationsCache[stageId];
    setStageConfirmModal({
      open: true,
      dealId,
      stageId,
      fromName: fromStage?.name ?? "—",
      toName: toStage?.name ?? "—",
      hasAutomations,
    });
  };

  const handleStageConfirm = async (mode: StageChangeMode) => {
    const { dealId, stageId } = stageConfirmModal;
    setStageConfirmModal({ open: false, dealId: "", stageId: "", fromName: "", toName: "", hasAutomations: false });
    await moveDeal(dealId, stageId, mode);
  };

  const confirmForceStageMoveKanban = async () => {
    const { dealId, stageId } = stageBlockDialog;
    setStageBlockDialog({ open: false, dealId: "", stageId: "", hasOffers: false });
    // Force moves default to correction mode
    await moveDeal(dealId, stageId, "correction");
  };

  const confirmForceChecklistMove = async () => {
    const { dealId, stageId } = checklistBlockDialog;
    setChecklistBlockDialog({ open: false, dealId: "", stageId: "", message: "" });
    await moveDeal(dealId, stageId, "correction");
  };
  // Keep ref always up-to-date so touch useEffect closure can call it
  requestMoveRef.current = requestMove;

  // "Następny krok" — process transition to next stage by sort_order
  const handleNextStep = async (dealId: string) => {
    const deal = deals.find(d => d.id === dealId);
    if (!deal?.pipeline_stage_id) return;
    const currentStage = stages.find(s => s.id === deal.pipeline_stage_id);
    if (!currentStage) return;
    const activeStgs = stages.filter(s => !s.is_win && !s.is_loss).sort((a, b) => a.sort_order - b.sort_order);
    const currentIdx = activeStgs.findIndex(s => s.id === currentStage.id);
    if (currentIdx < 0 || currentIdx >= activeStgs.length - 1) {
      toast({ title: "Brak następnego etapu", description: "Transakcja jest na ostatnim etapie lejka." });
      return;
    }
    const nextStage = activeStgs[currentIdx + 1];

    // Role restriction
    if (RESTRICTED_STAGE_NAMES.includes(nextStage.name) && !canAccessRestrictedStages) {
      toast({ title: "Brak uprawnień", description: `Przejście do etapu "${nextStage.name}" wymaga roli Kierownika lub Administratora.`, variant: "destructive" });
      return;
    }

    // Checklist blocking
    const blockResult = await checkStageBlock(dealId, nextStage.id);
    if (blockResult.blocked) {
      setChecklistBlockDialog({ open: true, dealId, stageId: nextStage.id, message: blockResult.message || "Checklista nie jest ukończona" });
      return;
    }

    // Procurement blockers (Realizacja pipeline only)
    if (activeTab === "realizacja") {
      const { data: procItems } = await supabase
        .from("procurement_items")
        .select("id, status")
        .eq("deal_id", dealId)
        .eq("is_active", true);
      const items = procItems ?? [];

      if (items.length > 0) {
        // "Do realizacji" → "Zamówienie towaru": all must be >= ZAMOWIONE
        if (currentStage.name === "Do realizacji") {
          const notReady = items.filter(i => i.status === "do_zamowienia");
          if (notReady.length > 0) {
            toast({ title: "Uzupełnij Towar", description: 'Ustaw min. status "Zamówione" dla wszystkich pozycji towaru.', variant: "destructive" });
            setProcurementModalDealId(dealId);
            return;
          }
        }
        // "Zamówienie towaru" → "Planowanie terminu": all must be DOSTEPNE or NIE_DOTYCZY
        if (currentStage.name === "Zamówienie towaru") {
          const notAvailable = items.filter(i => i.status !== "dostepne" && i.status !== "nie_dotyczy");
          if (notAvailable.length > 0) {
            toast({ title: "Towar niegotowy", description: 'Ustaw status "Dostępne" lub "Nie dotyczy" dla wszystkich pozycji.', variant: "destructive" });
            setProcurementModalDealId(dealId);
            return;
          }
        }
      }

      // Install window prerequisite: Zamówienie towaru → Planowanie terminu requires dates set
      if (currentStage.name === "Zamówienie towaru") {
        const dealData = deals.find(d => d.id === dealId);
        if (!dealData?.planned_install_from || !dealData?.planned_install_to) {
          toast({
            title: "Brak wstępnego terminu montażu",
            description: 'Ustal okno montażu (daty od-do) przed przejściem do etapu "Planowanie terminu".',
            variant: "destructive",
          });
          openDealDetail(dealId);
          return;
        }
      }
    }

    // Install window guard (Planowanie terminu → Montaż w toku)
    if (activeTab === "realizacja" && currentStage.name === "Planowanie terminu") {
      const dealData = deals.find(d => d.id === dealId);
      // 1. Block if no dates set
      if (!dealData?.planned_install_from || !dealData?.planned_install_to) {
        toast({
          title: "Brak okna montażu",
          description: 'Ustal okno montażu (daty od-do) przed przejściem do etapu "Montaż w toku".',
          variant: "destructive",
        });
        openDealDetail(dealId);
        return;
      }
      // 2. If dates set but not confirmed — show confirm modal
      if (!(dealData as any)?.install_window_confirmed) {
        setInstallConfirmModal({
          dealId,
          nextStageId: nextStage.id,
          from: dealData?.planned_install_from ?? null,
          to: dealData?.planned_install_to ?? null,
        });
        return;
      }
      // 3. If confirmed, proceed directly
      await moveDeal(dealId, nextStage.id, "process");
      return;
    }

    // Stage blocking: offer-based guards for sales pipeline stages
    const nextSortOrder = nextStage.sort_order ?? 0;
    if (nextSortOrder >= 6 && activeTab === "sprzedaz") {
      const { data: dealOffers } = await supabase.from("offers").select("id, status").eq("deal_id", dealId);
      const offers = (dealOffers ?? []) as { id: string; status: string }[];

      // sort_order >= 6: need ≥1 offer, all must be sent/in_play/accepted
      if (offers.length === 0) {
        toast({ title: "Brak ofert", description: "Dodaj przynajmniej jedną ofertę przed przejściem do tego etapu.", variant: "destructive" });
        return;
      }
      const allReady = offers.every(o => ["sent", "in_play", "accepted"].includes(o.status));
      if (!allReady) {
        toast({ title: "Oferty nie są gotowe", description: 'Wszystkie oferty muszą mieć status "Wysłane", "W grze" lub "Zaakceptowana".', variant: "destructive" });
        return;
      }

      // sort_order >= 7: need ≥1 offer in_play or accepted
      if (nextSortOrder >= 7) {
        const hasInPlayOrAccepted = offers.some(o => o.status === "in_play" || o.status === "accepted");
        if (!hasInPlayOrAccepted) {
          toast({ title: "Brak oferty w negocjacjach", description: 'Przynajmniej jedna oferta musi mieć status "W grze" lub "Zaakceptowana".', variant: "destructive" });
          return;
        }
      }

      // sort_order >= 8: require accepted offers
      if (nextSortOrder >= 8) {
        const hasAccepted = offers.some(o => o.status === "accepted");
        if (!hasAccepted) {
          setStageBlockDialog({ open: true, dealId, stageId: nextStage.id, hasOffers: offers.length > 0 });
          return;
        }
      }
    }

    // Process transition — automations fire
    await moveDeal(dealId, nextStage.id, "process");
  };

  const handleOnHoldConfirm = async (data: { reason: string; until: string | null; note: string }) => {
    if (!realizationActionDealId) return;
    const dealId = realizationActionDealId;
    await supabase.from("deals").update({
      realization_status: "on_hold",
      on_hold_reason: data.reason,
      on_hold_until: data.until,
      on_hold_note: data.note,
      status_changed_at: new Date().toISOString(),
      status_changed_by: user?.id || null,
    } as any).eq("id", dealId);
    const deal = deals.find(d => d.id === dealId);
    const clientRes = await supabase.from("deals").select("client_id").eq("id", dealId).maybeSingle();
    const desc = `Realizacja: Montaż na później (powód: ${data.reason}${data.until ? `, przypomnij: ${data.until}` : ""})`;
    await logDealEvent({ dealId, clientId: clientRes?.data?.client_id, eventType: "realization_status", description: desc, userId: user?.id });
    await logTimelineEvent({ eventType: "realization_status", title: desc, description: `${deal?.title || ""} — ${desc}`, clientId: clientRes?.data?.client_id, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
    setOnHoldModalOpen(false);
    setRealizationActionDealId(null);
    loadDeals();
  };

  const handleReadyToInvoiceConfirm = async (note: string) => {
    if (!realizationActionDealId) return;
    const dealId = realizationActionDealId;
    await supabase.from("deals").update({
      realization_status: "ready_to_invoice",
      ready_to_invoice_note: note || null,
      status_changed_at: new Date().toISOString(),
      status_changed_by: user?.id || null,
    } as any).eq("id", dealId);
    const deal = deals.find(d => d.id === dealId);
    const clientRes = await supabase.from("deals").select("client_id").eq("id", dealId).maybeSingle();
    const desc = "Realizacja: Do rozliczenia";
    await logDealEvent({ dealId, clientId: clientRes?.data?.client_id, eventType: "realization_status", description: desc, userId: user?.id });
    await logTimelineEvent({ eventType: "realization_status", title: desc, description: `${deal?.title || ""} — ${desc}`, clientId: clientRes?.data?.client_id, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
    setReadyToInvoiceModalOpen(false);
    setRealizationActionDealId(null);
    loadDeals();
  };

  const handleResumeRealization = async (dealId: string) => {
    await supabase.from("deals").update({
      realization_status: "active",
      on_hold_reason: null,
      on_hold_until: null,
      on_hold_note: null,
      ready_to_invoice_note: null,
      status_changed_at: new Date().toISOString(),
      status_changed_by: user?.id || null,
    } as any).eq("id", dealId);
    const deal = deals.find(d => d.id === dealId);
    const clientRes = await supabase.from("deals").select("client_id").eq("id", dealId).maybeSingle();
    const desc = "Realizacja: Wznowiono";
    await logDealEvent({ dealId, clientId: clientRes?.data?.client_id, eventType: "realization_status", description: desc, userId: user?.id });
    await logTimelineEvent({ eventType: "realization_status", title: desc, description: `${deal?.title || ""} — ${desc}`, clientId: clientRes?.data?.client_id, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
    loadDeals();
  };

  // "Rozlicz" — open settlement checklist before moving
  const handleRozlicz = (dealId: string) => {
    setSettlementModalDealId(dealId);
    setSettlementModalMode("rozlicz");
  };

  const handleRozliczConfirmed = async (dealId: string) => {
    const doRozliczeniaStage = stages.find(s => s.name === DO_ROZLICZENIA_STAGE_NAME);
    if (!doRozliczeniaStage) return;
    await moveDeal(dealId, doRozliczeniaStage.id, "process");
  };

  // "Zakończ" — confirmed move from Do rozliczenia to Zakończone (is_win stage, hidden from kanban)
  const handleZakonczConfirmed = async (dealId: string) => {
    const deal = deals.find(d => d.id === dealId);
    const clientRes = await supabase.from("deals").select("client_id").eq("id", dealId).maybeSingle();
    await supabase.from("deals").update({ pipeline_stage_id: ZAKONCZONE_STAGE_ID }).eq("id", dealId);
    const desc = "Realizacja: Zakończone";
    await logDealEvent({ dealId, clientId: clientRes?.data?.client_id, eventType: "stage_changed", description: desc, userId: user?.id });
    await logTimelineEvent({ eventType: "deal_stage_changed", title: desc, description: `${deal?.title || ""} — ${desc}`, clientId: clientRes?.data?.client_id, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
    toast({ title: "Transakcja zakończona" });
    setZakonczConfirmDealId(null);
    loadDeals();
  };

  const confirmLostMove = async () => {
    if (!lostDealId || !lostStageId) return;
    const reasonNames = selectedLostReasons.map(id => lostReasons.find(r => r.id === id)?.name).filter(Boolean);
    const lostReason = [...reasonNames, lostNote.trim()].filter(Boolean).join("; ");
    await supabase.from("deals").update({ lost_reason: lostReason || null, stage: "lost" as any, pipeline_stage_id: null } as any).eq("id", lostDealId);

    const deal = deals.find(d => d.id === lostDealId);
    const clientRes = await supabase.from("deals").select("client_id").eq("id", lostDealId).maybeSingle();
    await logDealEvent({
      dealId: lostDealId,
      clientId: clientRes?.data?.client_id,
      eventType: "stage_changed",
      description: `Oznaczono jako przegraną: ${lostReason || "brak powodu"}`,
      userId: user?.id,
    });

    setLostDialogOpen(false);
    setLostDealId(null);
    setLostStageId(null);
    loadDeals();
  };

  const moveDeal = async (dealId: string, stageId: string, mode: StageChangeMode = "correction") => {
    const deal = deals.find(d => d.id === dealId);
    
    if (deal?.is_deferred) {
      await supabase.from("deals").update({ is_deferred: false, deferred_until: null, deferred_reason: null } as any).eq("id", dealId);
      await supabase.from("reminders").delete().eq("deal_id", dealId);
    }

    const oldStageId = deal?.pipeline_stage_id;
    const [fromStageRes, toStageRes, dealClientRes] = await Promise.all([
      oldStageId ? supabase.from("pipeline_stages").select("name").eq("id", oldStageId).maybeSingle() : null,
      supabase.from("pipeline_stages").select("name").eq("id", stageId).maybeSingle(),
      supabase.from("deals").select("client_id").eq("id", dealId).maybeSingle(),
    ]);

    await supabase.from("deals").update({ pipeline_stage_id: stageId }).eq("id", dealId);

    const fromName = fromStageRes?.data?.name || "—";
    const toName = toStageRes?.data?.name || "—";
    const clientId = dealClientRes?.data?.client_id;
    const isProcess = mode === "process";
    const description = isProcess
      ? `Przejście procesowe: ${fromName} → ${toName}`
      : `Ręczna korekta etapu: ${fromName} → ${toName}`;

    await logDealEvent({
      dealId,
      clientId,
      eventType: "stage_changed",
      description,
      userId: user?.id,
      metadata: { mode, from_stage: fromName, to_stage: toName },
    });
    await logTimelineEvent({
      eventType: "deal_stage_changed",
      title: description,
      description: `Szansa "${deal?.title || ""}" — ${description}`,
      clientId,
      dealId,
      entityType: "deal",
      entityId: dealId,
      userId: user?.id,
      metadata: { mode, from_stage: fromName, to_stage: toName },
    });
    await supabase.from("activities").insert({
      deal_id: dealId,
      client_id: clientId || null,
      activity_type: "status_change" as any,
      title: description,
      description: `Szansa "${deal?.title || ""}" — ${description}`,
      created_by: user?.id || null,
    });

    // Run automations ONLY in process mode
    if (isProcess && toName) {
      await createAutoTasks(dealId, toName, undefined, user?.id);
      await runStageAutomation({
        dealId,
        stageId,
        stageName: toName,
        clientId,
        userId: user?.id,
        paymentType: deal?.payment_type,
      });
    }

    // Sync procurement items when entering Realizacja pipeline
    if (activeTab === "realizacja") {
      await syncProcurementItems(dealId);
    }

    // If moved to "Wstępna akceptacja", ask about archiving non-accepted offers
    const toStageObj = stages.find(s => s.id === stageId);
    if (toStageObj?.sort_order === 8) {
      const { data: nonAcceptedOffers } = await supabase
        .from("offers")
        .select("id, status")
        .eq("deal_id", dealId)
        .neq("status", "accepted")
        .neq("status", "archived");
      if (nonAcceptedOffers && nonAcceptedOffers.length > 0) {
        setArchiveOffersDialog({ open: true, dealId, stageId, offerCount: nonAcceptedOffers.length });
      }
    }
    
    loadDeals();
  };

  const getDealsForStage = (stage: PipelineStage) => {
    return deals.filter(d => {
      if (d.is_deferred) return false;
      if (d.pipeline_stage_id !== stage.id) return false;
      if (activeTab === "realizacja") {
        if ((d as any).realization_enabled === false) return false;
        const status = (d as any).realization_status || "active";
        if (realizationFilter === "completed") return false;
        if (realizationFilter !== "all") {
          if (realizationFilter !== status) return false;
        } else {
          if (status === "on_hold") return false;
          if (status === "ready_to_invoice") return false;
        }
      }
      // Kanban quick filters (sales tab only)
      if (activeTab === "sprzedaz" && kanbanQuickFilter !== "all") {
        const na = dealNextActivity[d.id];
        if (kanbanQuickFilter === "mine") {
          if (!na?.assignee_user_id || na.assignee_user_id !== user?.id) return false;
        }
        if (kanbanQuickFilter === "overdue") {
          if (!na?.due_date || na.due_date >= new Date().toISOString().slice(0, 10)) return false;
        }
      }
      return true;
    });
  };

  const activeStages = stages.filter(s => !s.is_win && !s.is_loss);
  const firstStage = activeStages[0] ?? null;

  const currentYear = new Date().getFullYear();
  const wonDeals = deals.filter(d => (d as any).stage === "won" && !d.is_deferred);
  const lostDealsAll = deals.filter(d => (d as any).stage === "lost" && !d.is_deferred);
  const lostDeals = lostDealsAll.filter(d => new Date(d.created_at).getFullYear() === currentYear);
  const deferredDeals = [...deals.filter(d => d.is_deferred)].sort((a, b) => {
    const aDate = a.deferred_until ? new Date(a.deferred_until).getTime() : Infinity;
    const bDate = b.deferred_until ? new Date(b.deferred_until).getTime() : Infinity;
    return aDate - bDate;
  });
  const wonTotal = wonDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
  const lostTotal = lostDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
  const deferredTotal = deferredDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);

  // --- Quick filter field definitions ---
  const filterFields: FilterFieldDef[] = useMemo(() => {
    const stageOptions = stages.map(s => ({ value: s.id, label: s.name }));
    const scopeOptions = scopeTypeDefs.map(s => ({ value: s.id, label: s.name }));
    return [
      { key: "title", label: "Tytuł", type: "text" as const },
      { key: "client_name", label: "Klient", type: "text" as const },
      { key: "value", label: "Wartość (PLN)", type: "number" as const },
      { key: "stage", label: "Etap", type: "select" as const, options: stageOptions },
      { key: "scope", label: "Zakres", type: "select" as const, options: scopeOptions },
      { key: "created_at", label: "Data utworzenia", type: "date" as const },
      { key: "next_action_date", label: "Następna akcja", type: "date" as const },
      { key: "address", label: "Adres", type: "text" as const },
      { key: "city", label: "Miasto", type: "text" as const },
    ];
  }, [stages, scopeTypeDefs]);

  const getFieldValue = (deal: Deal, fieldKey: string): any => {
    switch (fieldKey) {
      case "title": return deal.title;
      case "client_name": return deal.clients?.name ?? "";
      case "value": return deal.value ?? 0;
      case "stage": return deal.pipeline_stage_id ?? "";
      case "scope": return (deal.scope_types ?? [])[0] ?? "";
      case "created_at": return deal.created_at;
      case "next_action_date": return deal.next_action_date ?? "";
      case "address": return deal.clients?.address ?? "";
      case "city": return deal.clients?.city ?? "";
      default: return "";
    }
  };

  // Active (non-won, non-lost, non-deferred) deals for list view
  const activeDeals = useMemo(() => {
    return deals.filter(d => !d.is_deferred && activeStages.some(s => s.id === d.pipeline_stage_id));
  }, [deals, activeStages]);

  const filteredListDeals = useMemo(() => {
    const filtered = applyFilters(activeDeals, filterConditions, filterFields, getFieldValue);
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const va = getFieldValue(a, sortKey);
      const vb = getFieldValue(b, sortKey);
      let cmp = 0;
      if (typeof va === "number" && typeof vb === "number") {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), "pl");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [activeDeals, filterConditions, filterFields, sortKey, sortDir]);

  const loadDealItems = async (dealIds: string[], setter: (v: Record<string, any[]>) => void) => {
    if (dealIds.length === 0) { setter({}); return; }
    const { data } = await supabase.from("deal_items").select("*").in("deal_id", dealIds);
    const grouped: Record<string, any[]> = {};
    (data ?? []).forEach((item: any) => {
      if (!grouped[item.deal_id]) grouped[item.deal_id] = [];
      grouped[item.deal_id].push(item);
    });
    setter(grouped);
  };

  const openDealDetail = (dealId: string) => {
    setDetailDealId(dealId);
    setDetailOpen(true);
  };

  const restoreDeferred = async (dealId: string) => {
    const firstStg = activeStages[0] ?? stages.find(s => !s.is_win && !s.is_loss);
    if (!firstStg) return;
    await supabase.from("deals").update({ is_deferred: false, deferred_until: null, deferred_reason: null } as any).eq("id", dealId);
    await supabase.from("deals").update({ pipeline_stage_id: firstStg.id }).eq("id", dealId);
    await supabase.from("reminders").delete().eq("deal_id", dealId);
    toast({ title: "Przywrócono do lejka" });
    loadDeals();
  };

  return (
    <div className="space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-3">
          {/* Pipeline tab switcher */}
          <div className="flex rounded-lg border border-border overflow-hidden">
            <Button
              variant={activeTab === "sprzedaz" ? "default" : "ghost"}
              size="sm"
              className="rounded-none h-8 text-xs"
              onClick={() => setSearchParams({})}
            >
              Sprzedaż
            </Button>
            <Button
              variant={activeTab === "realizacja" ? "default" : "ghost"}
              size="sm"
              className="rounded-none h-8 text-xs"
              onClick={() => setSearchParams({ tab: "realizacja" })}
            >
              Realizacja
            </Button>
            <Button
              variant={activeTab === "dotacje" ? "default" : "ghost"}
              size="sm"
              className="rounded-none h-8 text-xs"
              onClick={() => setSearchParams({ tab: "dotacje" })}
            >
              Dotacje
            </Button>
          </div>
          <div className="flex rounded-lg border border-border overflow-hidden">
            <Button variant={viewMode === "kanban" ? "default" : "ghost"} size="sm" className="rounded-none h-8" onClick={() => setViewMode("kanban")}>
              <LayoutGrid className="h-4 w-4" />
            </Button>
            <Button variant={viewMode === "list" ? "default" : "ghost"} size="sm" className="rounded-none h-8" onClick={() => setViewMode("list")}>
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {activeTab === "sprzedaz" && (
            <>
          {/* Contracts signed popover */}
          <ContractsSignedKPI onOpenDeal={openDealDetail} />

          {/* Lost header - table-based popover + modal */}
          <div className="flex items-center rounded-md border border-destructive/40">
            <Popover>
              <PopoverTrigger asChild>
                <button className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-destructive hover:bg-destructive/10 rounded-md transition-colors">
                  <XCircle className="h-4 w-4" />
                  Przegrane {currentYear}
                  <Badge variant="secondary" className="ml-0.5">{lostDeals.length}</Badge>
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[520px] max-h-[420px] overflow-y-auto p-0" align="end">
                <div className="p-3 border-b bg-destructive/5">
                  <h3 className="font-semibold text-sm flex items-center gap-1.5"><XCircle className="h-4 w-4 text-destructive" /> Przegrane — {currentYear}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{lostDeals.length} transakcji · <span className="font-bold text-destructive">{lostTotal.toLocaleString("pl-PL")} PLN</span></p>
                </div>
                {lostDeals.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">Brak przegranych w tym roku</p>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Data</TableHead>
                          <TableHead>Klient</TableHead>
                          <TableHead className="text-right">Kwota</TableHead>
                          <TableHead>Etap</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {lostDeals.slice(0, 5).map(deal => {
                          const stage = stages.find(s => s.id === deal.pipeline_stage_id);
                          return (
                            <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openDealDetail(deal.id)}>
                              <TableCell>{new Date(deal.created_at).toLocaleDateString("pl-PL")}</TableCell>
                              <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                              <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                              <TableCell>
                                {stage && <Badge variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: stage.color, color: stage.color }}>{stage.name}</Badge>}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    <div className="p-2 border-t text-center">
                      <button className="text-xs text-primary hover:underline font-medium" onClick={() => { setLostModalOpen(true); setLostModalPage(0); setLostModalSearch(""); }}>
                        Pokaż więcej{lostDeals.length > 5 ? ` (${lostDeals.length - 5} pozostałych)` : ""}
                      </button>
                    </div>
                  </>
                )}
              </PopoverContent>
            </Popover>
          </div>

          {/* Deferred header - table-based popover + modal, sorted by deferred_until */}
          <div className="flex items-center rounded-md border border-amber-500/40">
            <Popover>
              <PopoverTrigger asChild>
                <button className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-amber-600 hover:bg-amber-500/10 rounded-md transition-colors">
                  <Clock className="h-4 w-4" />
                  Na później
                  <Badge variant="secondary" className="ml-0.5">{deferredDeals.length}</Badge>
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[560px] max-h-[420px] overflow-y-auto p-0" align="end">
                <div className="p-3 border-b bg-amber-500/5">
                  <h3 className="font-semibold text-sm flex items-center gap-1.5"><Clock className="h-4 w-4 text-amber-600" /> Odłożone na później</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{deferredDeals.length} transakcji · <span className="font-bold text-amber-600">{deferredTotal.toLocaleString("pl-PL")} PLN</span></p>
                </div>
                {deferredDeals.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">Brak odłożonych szans</p>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Przypomnienie</TableHead>
                          <TableHead>Klient</TableHead>
                          <TableHead className="text-right">Kwota</TableHead>
                          <TableHead>Powód</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {deferredDeals.slice(0, 5).map(deal => (
                          <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openDealDetail(deal.id)}>
                            <TableCell className={deal.deferred_until && new Date(deal.deferred_until) <= new Date() ? "text-destructive font-medium" : ""}>
                              {deal.deferred_until ? new Date(deal.deferred_until).toLocaleDateString("pl-PL") : "—"}
                            </TableCell>
                            <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                            <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                            <TableCell className="text-muted-foreground max-w-[140px] truncate">{deal.deferred_reason ?? "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <div className="p-2 border-t text-center">
                      <button className="text-xs text-primary hover:underline font-medium" onClick={() => { setDeferredModalOpen(true); setDeferredModalPage(0); setDeferredModalSearch(""); }}>
                        Pokaż więcej{deferredDeals.length > 5 ? ` (${deferredDeals.length - 5} pozostałych)` : ""}
                      </button>
                    </div>
                  </>
                )}
              </PopoverContent>
            </Popover>
          </div>

            </>
          )}

          {activeTab === "realizacja" && (
            <>
              {/* On Hold header with popover + filter icon */}
              {(() => {
                const onHoldDeals = deals
                  .filter(d => !d.is_deferred && activeStages.some(s => s.id === d.pipeline_stage_id) && (d as any).realization_status === "on_hold")
                  .sort((a, b) => {
                    const aDate = (a as any).status_changed_at || a.created_at;
                    const bDate = (b as any).status_changed_at || b.created_at;
                    return new Date(bDate).getTime() - new Date(aDate).getTime();
                  });
                const onHoldCount = onHoldDeals.length;
                const isFilterActive = realizationFilter === "on_hold";
                return (
                  <div className={`flex items-center rounded-md border ${isFilterActive ? "border-amber-500 ring-1 ring-amber-500/30" : "border-amber-500/40"}`}>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-amber-600 hover:bg-amber-500/10 rounded-l-md transition-colors">
                          <Pause className="h-4 w-4" />
                          Na później
                          <Badge variant="secondary" className="ml-0.5">{onHoldCount}</Badge>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[520px] max-h-[420px] overflow-y-auto p-0" align="end">
                        <div className="p-3 border-b bg-amber-500/5">
                          <h3 className="font-semibold text-sm flex items-center gap-1.5"><Pause className="h-4 w-4 text-amber-600" /> Montaż na później</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">{onHoldCount} transakcji</p>
                        </div>
                        {onHoldCount === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-6">Brak odłożonych montaży</p>
                        ) : (
                          <>
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Data</TableHead>
                                  <TableHead>Klient</TableHead>
                                  <TableHead>Zakres</TableHead>
                                  <TableHead className="text-right">Kwota</TableHead>
                                  <TableHead>Etap</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {onHoldDeals.slice(0, 10).map(deal => {
                                  const stage = stages.find(s => s.id === deal.pipeline_stage_id);
                                  const types = deal.scope_types ?? [];
                                  const scopeLabel = types.length > 0
                                    ? types.map(id => scopeTypeDefs.find(s => s.id === id)?.name).filter(Boolean).join(", ")
                                    : SCOPE_LABELS[deal.scope_type] ?? deal.scope_type;
                                  return (
                                    <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openDealDetail(deal.id)}>
                                      <TableCell>{new Date((deal as any).status_changed_at || deal.created_at).toLocaleDateString("pl-PL")}</TableCell>
                                      <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                                      <TableCell className="text-muted-foreground">{scopeLabel}</TableCell>
                                      <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                                      <TableCell>
                                        {stage && <Badge variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: stage.color, color: stage.color }}>{stage.name}</Badge>}
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                            <div className="p-2 border-t text-center">
                              <button className="text-xs text-primary hover:underline font-medium" onClick={() => { setFullPanelStatus("on_hold"); setFullPanelPage(0); }}>
                                Pokaż więcej{onHoldCount > 10 ? ` (${onHoldCount - 10} pozostałych)` : ""}
                              </button>
                            </div>
                          </>
                        )}
                      </PopoverContent>
                    </Popover>
                    <button
                      className={`flex items-center px-1.5 py-1.5 border-l transition-colors rounded-r-md ${isFilterActive ? "bg-amber-500/20 text-amber-700" : "text-amber-500 hover:bg-amber-500/10"} ${isFilterActive ? "border-amber-500" : "border-amber-500/40"}`}
                      title={isFilterActive ? "Usuń filtr" : "Filtruj tablicę: Na później"}
                      onClick={() => setRealizationFilter(isFilterActive ? "all" : "on_hold")}
                    >
                      {isFilterActive ? <X className="h-3.5 w-3.5" /> : <Filter className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                );
              })()}

              {/* Ready to Invoice header with popover + filter icon */}
              {(() => {
                const invoiceDeals = deals
                  .filter(d => !d.is_deferred && activeStages.some(s => s.id === d.pipeline_stage_id) && (d as any).realization_status === "ready_to_invoice")
                  .sort((a, b) => {
                    const aDate = (a as any).status_changed_at || a.created_at;
                    const bDate = (b as any).status_changed_at || b.created_at;
                    return new Date(bDate).getTime() - new Date(aDate).getTime();
                  });
                const invoiceCount = invoiceDeals.length;
                const isFilterActive = realizationFilter === "ready_to_invoice";
                return (
                  <div className={`flex items-center rounded-md border ${isFilterActive ? "border-blue-500 ring-1 ring-blue-500/30" : "border-blue-500/40"}`}>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-blue-600 hover:bg-blue-500/10 rounded-l-md transition-colors">
                          <Receipt className="h-4 w-4" />
                          Do rozliczenia
                          <Badge variant="secondary" className="ml-0.5">{invoiceCount}</Badge>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[520px] max-h-[420px] overflow-y-auto p-0" align="end">
                        <div className="p-3 border-b bg-blue-500/5">
                          <h3 className="font-semibold text-sm flex items-center gap-1.5"><Receipt className="h-4 w-4 text-blue-600" /> Do rozliczenia</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">{invoiceCount} transakcji</p>
                        </div>
                        {invoiceCount === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-6">Brak transakcji do rozliczenia</p>
                        ) : (
                          <>
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Data</TableHead>
                                  <TableHead>Klient</TableHead>
                                  <TableHead>Zakres</TableHead>
                                  <TableHead className="text-right">Kwota</TableHead>
                                  <TableHead>Etap</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {invoiceDeals.slice(0, 10).map(deal => {
                                  const stage = stages.find(s => s.id === deal.pipeline_stage_id);
                                  const types = deal.scope_types ?? [];
                                  const scopeLabel = types.length > 0
                                    ? types.map(id => scopeTypeDefs.find(s => s.id === id)?.name).filter(Boolean).join(", ")
                                    : SCOPE_LABELS[deal.scope_type] ?? deal.scope_type;
                                  return (
                                    <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openDealDetail(deal.id)}>
                                      <TableCell>{new Date((deal as any).status_changed_at || deal.created_at).toLocaleDateString("pl-PL")}</TableCell>
                                      <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                                      <TableCell className="text-muted-foreground">{scopeLabel}</TableCell>
                                      <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                                      <TableCell>
                                        {stage && <Badge variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: stage.color, color: stage.color }}>{stage.name}</Badge>}
                                      </TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                            <div className="p-2 border-t text-center">
                              <button className="text-xs text-primary hover:underline font-medium" onClick={() => { setFullPanelStatus("ready_to_invoice"); setFullPanelPage(0); }}>
                                Pokaż więcej{invoiceCount > 10 ? ` (${invoiceCount - 10} pozostałych)` : ""}
                              </button>
                            </div>
                          </>
                        )}
                      </PopoverContent>
                    </Popover>
                    <button
                      className={`flex items-center px-1.5 py-1.5 border-l transition-colors rounded-r-md ${isFilterActive ? "bg-blue-500/20 text-blue-700" : "text-blue-500 hover:bg-blue-500/10"} ${isFilterActive ? "border-blue-500" : "border-blue-500/40"}`}
                      title={isFilterActive ? "Usuń filtr" : "Filtruj tablicę: Do rozliczenia"}
                      onClick={() => setRealizationFilter(isFilterActive ? "all" : "ready_to_invoice")}
                    >
                      {isFilterActive ? <X className="h-3.5 w-3.5" /> : <Filter className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                );
              })()}
              {/* Zakończone header with popover + filter icon */}
              {(() => {
                const completedDeals = deals
                  .filter(d => d.pipeline_stage_id === ZAKONCZONE_STAGE_ID && !d.is_deferred)
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
                const completedCount = completedDeals.length;
                const completedTotal = completedDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
                const isFilterActive = realizationFilter === "completed";
                return (
                  <div className={`flex items-center rounded-md border ${isFilterActive ? "border-green-500 ring-1 ring-green-500/30" : "border-green-500/40"}`}>
                    <Popover>
                      <PopoverTrigger asChild>
                        <button className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm text-green-600 hover:bg-green-500/10 rounded-l-md transition-colors">
                          <CheckCircle2 className="h-4 w-4" />
                          Zakończone
                          <Badge variant="secondary" className="ml-0.5">{completedCount}</Badge>
                        </button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[520px] max-h-[420px] overflow-y-auto p-0" align="end">
                        <div className="p-3 border-b bg-green-500/5">
                          <h3 className="font-semibold text-sm flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-green-600" /> Zakończone</h3>
                          <p className="text-xs text-muted-foreground mt-0.5">{completedCount} transakcji · <span className="font-bold text-green-600">{completedTotal.toLocaleString("pl-PL")} PLN</span></p>
                        </div>
                        {completedCount === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-6">Brak zakończonych transakcji</p>
                        ) : (
                          <>
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead>Data</TableHead>
                                  <TableHead>Klient</TableHead>
                                  <TableHead>Zakres</TableHead>
                                  <TableHead className="text-right">Kwota</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {completedDeals.slice(0, 10).map(deal => {
                                  const types = deal.scope_types ?? [];
                                  const scopeLabel = types.length > 0
                                    ? types.map(id => scopeTypeDefs.find(s => s.id === id)?.name).filter(Boolean).join(", ")
                                    : SCOPE_LABELS[deal.scope_type] ?? deal.scope_type;
                                  return (
                                    <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openDealDetail(deal.id)}>
                                      <TableCell>{new Date(deal.created_at).toLocaleDateString("pl-PL")}</TableCell>
                                      <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                                      <TableCell className="text-muted-foreground">{scopeLabel}</TableCell>
                                      <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                                    </TableRow>
                                  );
                                })}
                              </TableBody>
                            </Table>
                            <div className="p-2 border-t text-center">
                              <button className="text-xs text-primary hover:underline font-medium" onClick={() => { setCompletedModalOpen(true); setCompletedModalPage(0); setCompletedModalSearch(""); }}>
                                Pokaż więcej{completedCount > 10 ? ` (${completedCount - 10} pozostałych)` : ""}
                              </button>
                            </div>
                          </>
                        )}
                      </PopoverContent>
                    </Popover>
                    <button
                      className={`flex items-center px-1.5 py-1.5 border-l transition-colors rounded-r-md ${isFilterActive ? "bg-green-500/20 text-green-700" : "text-green-500 hover:bg-green-500/10"} ${isFilterActive ? "border-green-500" : "border-green-500/40"}`}
                      title={isFilterActive ? "Usuń filtr" : "Filtruj: Zakończone"}
                      onClick={() => setRealizationFilter(isFilterActive ? "all" : "completed")}
                    >
                      {isFilterActive ? <X className="h-3.5 w-3.5" /> : <Filter className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                );
              })()}
            </>
          )}

          {activeTab === "sprzedaz" && (
          <Button className="gap-2" onClick={() => setNewDealOpen(true)}>
            <Plus className="h-4 w-4" /> Nowa transakcja
          </Button>
          )}
        </div>
      </div>

      {/* Active filter indicator for realizacja */}
      {activeTab === "realizacja" && realizationFilter !== "all" && (
        <div className="flex items-center gap-2 mb-1">
          <Badge variant="outline" className={`text-xs px-2 py-0.5 ${realizationFilter === "on_hold" ? "border-amber-500 text-amber-600" : realizationFilter === "completed" ? "border-green-500 text-green-600" : "border-blue-500 text-blue-600"}`}>
            Filtr: {realizationFilter === "on_hold" ? "Na później" : realizationFilter === "completed" ? "Zakończone" : "Do rozliczenia"}
            <button className="ml-1.5 hover:opacity-70" onClick={() => setRealizationFilter("all")}><X className="h-3 w-3" /></button>
          </Badge>
        </div>
      )}

      {/* Dotacje Kanban board */}
      {viewMode === "kanban" && activeTab === "dotacje" && (() => {
        const SUBSIDY_STAGES_ORDER = [
          "TERMIN_U_OPERATORA", "PRZYGOTOWANIE_DOKUMENTOW", "ZLOZONY_WOD", "POPRAWKI",
          "OCZEKIWANIE_NA_UMOWE", "DYSPOZYCJA", "OCZEKIWANIE_NA_ZALICZKE",
          "LICZNIK_120_DNI", "WOPY", "ZAKONCZONE_DOTACJA",
        ];
        const SUBSIDY_STAGE_LABELS_LOCAL: Record<string, string> = {
          TERMIN_U_OPERATORA: "Termin u operatora",
          PRZYGOTOWANIE_DOKUMENTOW: "Przygotowanie dok.",
          ZLOZONY_WOD: "Złożony WOD",
          POPRAWKI: "Poprawki",
          OCZEKIWANIE_NA_UMOWE: "Oczekiwanie na umowę",
          DYSPOZYCJA: "Dyspozycja",
          OCZEKIWANIE_NA_ZALICZKE: "Oczekiwanie na zaliczkę",
          LICZNIK_120_DNI: "Licznik 120 dni",
          WOPY: "WOP-y",
          ZAKONCZONE_DOTACJA: "Zakończone",
        };
        const SUBSIDY_STAGE_COLORS: Record<string, string> = {
          TERMIN_U_OPERATORA: "#6366f1",
          PRZYGOTOWANIE_DOKUMENTOW: "#8b5cf6",
          ZLOZONY_WOD: "#3b82f6",
          POPRAWKI: "#f59e0b",
          OCZEKIWANIE_NA_UMOWE: "#06b6d4",
          DYSPOZYCJA: "#10b981",
          OCZEKIWANIE_NA_ZALICZKE: "#f97316",
          LICZNIK_120_DNI: "#ef4444",
          WOPY: "#8b5cf6",
          ZAKONCZONE_DOTACJA: "#22c55e",
        };
        const WOD_STATUS_SHORT: Record<string, string> = {
          DRAFT: "Szkic", SUBMITTED: "Złożony", CORRECTION: "Poprawki", ACCEPTED: "OK", REJECTED: "Odrzucony",
        };

        return (
          <div className="flex gap-3 overflow-x-auto pb-4">
            {SUBSIDY_STAGES_ORDER.map(stageKey => {
              const casesInStage = subsidyCases.filter(c => c.subsidy_stage === stageKey);
              return (
                <div key={stageKey} className="min-w-[260px] max-w-[260px] flex-shrink-0">
                  <div className="mb-2 flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full" style={{ backgroundColor: SUBSIDY_STAGE_COLORS[stageKey] }} />
                    <span className="text-sm font-semibold">{SUBSIDY_STAGE_LABELS_LOCAL[stageKey]}</span>
                    <Badge variant="secondary" className="ml-auto text-xs">{casesInStage.length}</Badge>
                  </div>
                  <div className="space-y-2 min-h-[100px] rounded-xl p-2 bg-muted/50">
                    {casesInStage.map(sc => {
                      const deal = dotacjeDeals.find((d: any) => d.id === sc.deal_id);
                      if (!deal) return null;
                      const types = deal.scope_types ?? [];
                      const scopeLabels = types.length > 0
                        ? types.map((id: string) => scopeTypeDefs.find(s => s.id === id)).filter(Boolean)
                        : [{ name: SCOPE_LABELS[deal.scope_type] ?? deal.scope_type, color: "#6b7280" }];
                      const wopInfo = subsidyWopCounts[sc.id];
                      const daysRemaining = sc.advance_received_at ? (() => {
                        const daysSince = Math.floor((Date.now() - new Date(sc.advance_received_at).getTime()) / 86400000);
                        return 120 - daysSince;
                      })() : null;

                      return (
                        <Card
                          key={sc.id}
                          className="cursor-pointer hover:shadow-md transition-all hover:-translate-y-0.5 border-border/50"
                          onClick={() => { setDetailDealId(deal.id); setDetailOpen(true); }}
                        >
                          <CardContent className="p-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] text-muted-foreground">{new Date(deal.created_at).toLocaleDateString("pl-PL")}</span>
                              {deal.value && <span className="font-semibold text-xs text-primary">{Number(deal.value).toLocaleString("pl-PL")} PLN</span>}
                            </div>
                            <div className="font-medium text-sm">{deal.title}</div>
                            {scopeLabels.length > 0 && (
                              <div className="flex items-center gap-1 flex-wrap">
                                {scopeLabels.map((s: any, idx: number) => (
                                  <Badge key={idx} variant="outline" className="text-[9px] px-1 py-0 leading-tight" style={{ borderColor: s.color, color: s.color }}>
                                    {s.name}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {deal.clients && (
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                <User className="h-3 w-3 shrink-0" /><span className="truncate">{deal.clients.name}</span>
                              </div>
                            )}
                            {/* Mini status */}
                            <div className="space-y-0.5 pt-1 border-t border-border/30 text-[10px]">
                              {sc.operator_visit_at && (
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Calendar className="h-3 w-3 shrink-0" />
                                  <span>Operator: {new Date(sc.operator_visit_at).toLocaleDateString("pl-PL")}</span>
                                </div>
                              )}
                              {sc.wod_status && sc.wod_status !== "DRAFT" && (
                                <div className="flex items-center gap-1">
                                  <Badge variant="outline" className={`text-[8px] px-1 py-0 ${sc.wod_status === "ACCEPTED" ? "border-green-500/50 text-green-600" : sc.wod_status === "REJECTED" ? "border-destructive/50 text-destructive" : sc.wod_status === "CORRECTION" ? "border-amber-500/50 text-amber-600" : "border-primary/50 text-primary"}`}>
                                    WOD: {WOD_STATUS_SHORT[sc.wod_status] || sc.wod_status}
                                  </Badge>
                                </div>
                              )}
                              {wopInfo && wopInfo.total > 0 && (
                                <div className="text-muted-foreground">
                                  WOP: {wopInfo.current}/{wopInfo.total}{wopInfo.currentStatus ? `, ${wopInfo.currentStatus}` : ""}
                                </div>
                              )}
                              {daysRemaining !== null && (
                                <div className={`flex items-center gap-1 font-medium ${daysRemaining <= 30 ? "text-destructive" : daysRemaining <= 60 ? "text-amber-600" : "text-primary"}`}>
                                  <Clock className="h-3 w-3" />
                                  120 dni: {daysRemaining > 0 ? `${daysRemaining} dni` : `${Math.abs(daysRemaining)} po terminie!`}
                                </div>
                              )}
                              {deal.realization_enabled && (
                                <Badge variant="outline" className="text-[8px] px-1 py-0 border-green-500/50 text-green-600">
                                  <Play className="h-2.5 w-2.5 mr-0.5" /> Realizacja aktywna
                                </Badge>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                    {casesInStage.length === 0 && (
                      <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                        Brak
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Stage quicknav bar (sales kanban only) */}
      {viewMode === "kanban" && activeTab === "sprzedaz" && (
        <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b border-border/30 mb-1 flex items-center gap-1 py-1 overflow-x-auto scrollbar-none">
          {activeStages.map(stage => {
            const count = getDealsForStage(stage).length;
            return (
              <Tooltip key={stage.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => {
                      const col = columnRefs.current[stage.id];
                      if (col && kanbanRef.current) {
                        kanbanRef.current.scrollTo({ left: col.offsetLeft - kanbanRef.current.offsetLeft - 8, behavior: "smooth" });
                        setHighlightedStageId(stage.id);
                        setTimeout(() => setHighlightedStageId(null), 1500);
                      }
                    }}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-medium hover:bg-muted transition-colors shrink-0"
                  >
                    <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: stage.color }} />
                    <span className="text-muted-foreground">{count}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">{stage.name} ({count})</TooltipContent>
              </Tooltip>
            );
          })}
          <div className="border-l border-border/40 h-4 mx-1 shrink-0" />
          {(["all", "mine", "overdue"] as const).map(f => (
            <button
              key={f}
              onClick={() => setKanbanQuickFilter(prev => prev === f ? "all" : f)}
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-medium transition-colors shrink-0 ${kanbanQuickFilter === f && f !== "all" ? "bg-primary text-primary-foreground" : "hover:bg-muted text-muted-foreground"}`}
            >
              {f === "all" && "Firma"}
              {f === "mine" && "Moje"}
              {f === "overdue" && <><Clock className="h-2.5 w-2.5" /> Zaległe</>}
            </button>
          ))}
          {kanbanQuickFilter !== "all" && (
            <button onClick={() => setKanbanQuickFilter("all")} className="p-0.5 rounded hover:bg-muted shrink-0" title="Wyczyść filtr">
              <X className="h-2.5 w-2.5 text-muted-foreground" />
            </button>
          )}
        </div>
      )}

      {/* Kanban board */}
      {viewMode === "kanban" && activeTab !== "dotacje" && (
        <div ref={kanbanRef} className="flex gap-3 overflow-x-auto pb-4">
          {activeStages.map(stage => {
            const stageDeals = getDealsForStage(stage);
            return (
              <div key={stage.id} ref={el => { columnRefs.current[stage.id] = el; }} className="min-w-[280px] max-w-[280px] flex-shrink-0">
                <div className={`mb-2 flex items-center gap-2 px-1 py-0.5 rounded transition-all duration-300 ${highlightedStageId === stage.id ? "bg-primary/15 ring-2 ring-primary/40" : ""}`}>
                  <div className="h-3 w-3 rounded-full" style={{ backgroundColor: stage.color }} />
                  <span className="text-sm font-semibold">{stage.name}</span>
                  <Badge variant="secondary" className="ml-auto text-xs">{stageDeals.length}</Badge>
                </div>
                <div
                  data-stage-id={stage.id}
                  className={`space-y-2 min-h-[100px] rounded-xl p-2 transition-colors ${dragOverStageId === stage.id ? "bg-primary/10 ring-2 ring-primary/30" : "bg-muted/50"}`}
                  onDragOver={(e) => { e.preventDefault(); setDragOverStageId(stage.id); }}
                  onDragLeave={() => setDragOverStageId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverStageId(null);
                    if (draggedDealId) {
                      requestMove(draggedDealId, stage.id);
                      setDraggedDealId(null);
                    }
                  }}
                >
                  {stageDeals.map(deal => {
                    const types = deal.scope_types ?? [];
                    const scopeLabels = types.length > 0
                      ? types.map(id => scopeTypeDefs.find(s => s.id === id)).filter(Boolean)
                      : [{ name: SCOPE_LABELS[deal.scope_type] ?? deal.scope_type, color: "#6b7280" }];
                    const isOverdue = overdueDeals.has(deal.id);
                    const nextAct = dealNextActivity[deal.id];
                    const clientName = deal.clients?.name ?? "—";

                    return (
                      <Card
                        key={deal.id}
                        draggable
                        onDragStart={() => setDraggedDealId(deal.id)}
                        onDragEnd={() => { setDraggedDealId(null); setDragOverStageId(null); }}
                        data-deal-id={deal.id}
                        className={`cursor-grab active:cursor-grabbing hover:shadow-md transition-all hover:-translate-y-0.5 border-border/50 touch-none ${draggedDealId === deal.id ? "opacity-40 scale-95" : ""} ${isOverdue ? "border-destructive/40" : ""}`}
                        onClick={() => openDealDetail(deal.id)}
                      >
                        <CardContent className="p-2.5 space-y-1">
                          {/* Row 1: Client name only */}
                          <div className="flex items-center gap-1 min-w-0">
                            {isOverdue && (
                              <span title="Zaległe działania!" className="text-destructive animate-pulse shrink-0">
                                <Bell className="h-3 w-3 fill-destructive" />
                              </span>
                            )}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="text-xs font-medium truncate flex-1">{clientName}</span>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="text-xs max-w-[300px]">{clientName} — {deal.title}</TooltipContent>
                            </Tooltip>
                          </div>

                          {/* ===== SALES CARD ===== */}
                          {activeTab === "sprzedaz" && (
                            <>
                              {/* Row 2: Next activity */}
                              {nextAct ? (() => {
                                const cfg = getActivityCfg(nextAct.activity_type);
                                const Icon = cfg.icon;
                                const label = nextAct.goal_label || nextAct.title;
                                const dateStr = nextAct.due_date ? new Date(nextAct.due_date).toLocaleDateString("pl-PL", { day: "numeric", month: "short" }) : "";
                                const timeStr = nextAct.due_time ? nextAct.due_time.slice(0, 5) : "";
                                const isActOverdue = nextAct.due_date && nextAct.due_date < new Date().toISOString().slice(0, 10);
                                const prioClass = nextAct.priority ? priorityDotClass(nextAct.priority) : "";
                                return (
                                  <div className={`flex items-center gap-1 text-[10px] ${isActOverdue ? "text-destructive" : "text-muted-foreground"}`}>
                                    <Icon className={`h-3 w-3 shrink-0 ${cfg.color}`} />
                                    <span className="truncate flex-1">{label}</span>
                                    {prioClass && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${prioClass}`} />}
                                    {dateStr && <span className="shrink-0 tabular-nums">{dateStr}{timeStr ? ` ${timeStr}` : ""}</span>}
                                  </div>
                                );
                              })() : (
                                <div className="text-[10px] text-muted-foreground/50 italic">Brak zaplanowanych działań</div>
                              )}

                              {/* Row 3: Tags (max 3) + accepted offer badge */}
                              <div className="flex items-center gap-1 flex-wrap">
                                {scopeLabels.slice(0, 3).map((s: any, idx: number) => (
                                  <Badge key={idx} variant="outline" className="text-[8px] px-1 py-0 leading-tight" style={{ borderColor: s.color, color: s.color }}>
                                    {s.name}
                                  </Badge>
                                ))}
                                {scopeLabels.length > 3 && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Badge variant="outline" className="text-[8px] px-1 py-0 leading-tight">+{scopeLabels.length - 3}</Badge>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs">
                                      {scopeLabels.slice(3).map((s: any) => s.name).join(", ")}
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                                {dealAcceptedTotal[deal.id] > 0 && (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Badge className="text-[8px] px-1 py-0 ml-auto bg-green-600/10 text-green-700 border-green-600/30 hover:bg-green-600/20">
                                        Σ {Math.round(dealAcceptedTotal[deal.id]).toLocaleString("pl-PL")}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="text-xs">
                                      Zaakceptowane oferty: {dealAcceptedTotal[deal.id].toLocaleString("pl-PL")} PLN netto
                                    </TooltipContent>
                                  </Tooltip>
                                )}
                              </div>
                              {/* Confidence emoji for Negocjacje */}
                              {stage.name.toLowerCase().includes("negocjacje") && (() => {
                                const conf = (deal as any).deal_confidence || "MEDIUM";
                                const CONF_MAP: Record<string, { emoji: string; label: string }> = {
                                  VERY_LOW: { emoji: "😟", label: "Bardzo słabo" },
                                  LOW: { emoji: "😕", label: "Słabo" },
                                  MEDIUM: { emoji: "😐", label: "Średnio" },
                                  HIGH: { emoji: "🙂", label: "Dobrze" },
                                  VERY_HIGH: { emoji: "😄", label: "Bardzo dobrze" },
                                };
                                const c = CONF_MAP[conf] ?? CONF_MAP.MEDIUM;
                                return (
                                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                    <span>{c.emoji}</span>
                                    <span>{c.label}</span>
                                  </div>
                                );
                              })()}
                              {/* New offer in progress badge */}
                              {(deal as any).new_offer_in_progress && (
                                <Badge className="text-[8px] px-1 py-0 bg-amber-500/10 text-amber-700 border-amber-500/30 hover:bg-amber-500/20">
                                  W trakcie: nowa oferta
                                </Badge>
                              )}
                            </>
                          )}

                          {/* ===== REALIZACJA CARD ===== */}
                          {activeTab === "realizacja" && (
                            <>
                              {/* Row 2: Install window */}
                              {(() => {
                                const hasInstallDates = deal.planned_install_from || deal.planned_install_to;
                                const isConfirmed = (deal as any).install_window_confirmed;
                                if (hasInstallDates) {
                                  return (
                                    <div className="flex items-center justify-between gap-1 text-[10px]">
                                      <div className="flex items-center gap-1">
                                        <Calendar className="h-3 w-3 text-primary shrink-0" />
                                        <span className="font-medium">
                                          {deal.planned_install_from ? new Date(deal.planned_install_from).toLocaleDateString("pl-PL", { day: "numeric", month: "short" }) : "?"} – {deal.planned_install_to ? new Date(deal.planned_install_to).toLocaleDateString("pl-PL", { day: "numeric", month: "short" }) : "?"}
                                        </span>
                                      </div>
                                      <Badge variant="outline" className={`text-[8px] px-1 py-0 shrink-0 ${isConfirmed ? "border-green-500/50 text-green-600 bg-green-500/5" : "border-amber-500/50 text-amber-600 bg-amber-500/5"}`}>
                                        {isConfirmed ? "✓" : "?"}
                                      </Badge>
                                    </div>
                                  );
                                }
                                return (
                                  <div className="text-[10px] text-destructive flex items-center gap-1">
                                    <Calendar className="h-3 w-3" /> Brak okna
                                  </div>
                                );
                              })()}

                              {/* Row 3: Procurement counter */}
                              {procurementSummary[deal.id] ? (() => {
                                const proc = procurementSummary[deal.id];
                                const allDone = proc.available === proc.total && proc.total > 0;
                                return (
                                  <div
                                    className="flex items-center gap-1 text-[10px] cursor-pointer hover:bg-muted/30 rounded -mx-0.5 px-0.5 transition-colors"
                                    onClick={(e) => { e.stopPropagation(); setProcurementModalDealId(deal.id); }}
                                  >
                                    <Package className="h-3 w-3 text-primary shrink-0" />
                                    <span className={allDone ? "text-green-600 font-medium" : "text-muted-foreground"}>
                                      Towar: {proc.available}/{proc.total}
                                    </span>
                                  </div>
                                );
                              })() : (
                                <div className="flex items-center gap-1 text-[10px] text-muted-foreground/50">
                                  <Package className="h-3 w-3 shrink-0" /> Towar: —
                                </div>
                              )}

                              {/* Row 4: Priority badge + realization status */}
                              <div className="flex items-center gap-1">
                                {deal.realization_priority && (
                                  <Badge variant="outline" className={`text-[8px] px-1 py-0 ${getPriorityConfig(deal.realization_priority).badgeClass}`}>
                                    {getPriorityConfig(deal.realization_priority).label}
                                  </Badge>
                                )}
                                {(() => {
                                  const rs = (deal as any).realization_status || "active";
                                  if (rs === "on_hold") {
                                    const isOnHoldOverdue = (deal as any).on_hold_until && new Date((deal as any).on_hold_until) < new Date();
                                    return <Badge variant="outline" className={`text-[8px] px-1 py-0 ${isOnHoldOverdue ? "border-destructive/50 text-destructive" : "border-amber-500/50 text-amber-600"}`}>⏸{isOnHoldOverdue ? " ⚠" : ""}</Badge>;
                                  }
                                  if (rs === "ready_to_invoice") return <Badge variant="outline" className="text-[8px] px-1 py-0 border-blue-500/50 text-blue-600">📄</Badge>;
                                  return null;
                                })()}
                              </div>
                            </>
                          )}

                          {/* Action buttons — compact */}
                          {activeTab === "realizacja" ? (
                            <div className="flex items-center gap-1 pt-0.5">
                              {stage.name !== MONTAZ_W_TOKU_STAGE_NAME && stage.name !== DO_ROZLICZENIA_STAGE_NAME && !stage.is_win && (
                                <>
                                  <button onClick={(e) => { e.stopPropagation(); setRealizationActionDealId(deal.id); setOnHoldModalOpen(true); }} className="flex-1 flex items-center justify-center gap-0.5 text-[9px] font-medium text-amber-600 hover:bg-amber-500/10 rounded py-0.5 border border-amber-500/20" title="Na później">
                                    <Pause className="h-2.5 w-2.5" /> Wstrzymaj
                                  </button>
                                  <button onClick={(e) => { e.stopPropagation(); handleNextStep(deal.id); }} className="flex-1 flex items-center justify-center gap-0.5 text-[9px] font-medium text-primary hover:bg-primary/10 rounded py-0.5 border border-primary/20" title="Następny krok">
                                    <ChevronRight className="h-2.5 w-2.5" /> Dalej
                                  </button>
                                </>
                              )}
                              {stage.name === MONTAZ_W_TOKU_STAGE_NAME && (
                                <button onClick={(e) => { e.stopPropagation(); handleRozlicz(deal.id); }} className="flex-1 flex items-center justify-center gap-0.5 text-[9px] font-medium text-blue-600 hover:bg-blue-500/10 rounded py-0.5 border border-blue-500/20" title="Rozlicz">
                                  <Receipt className="h-2.5 w-2.5" /> Rozlicz
                                </button>
                              )}
                              {stage.name === DO_ROZLICZENIA_STAGE_NAME && (
                                <button onClick={(e) => { e.stopPropagation(); setSettlementModalDealId(deal.id); setSettlementModalMode("zakoncz"); }} className="flex-1 flex items-center justify-center gap-0.5 text-[9px] font-medium text-green-600 hover:bg-green-500/10 rounded py-0.5 border border-green-500/20" title="Zakończ">
                                  <CheckCircle2 className="h-2.5 w-2.5" /> Zakończ
                                </button>
                              )}
                            </div>
                          ) : (
                            <button onClick={(e) => { e.stopPropagation(); handleNextStep(deal.id); }} className="w-full flex items-center justify-center gap-0.5 text-[9px] font-medium text-primary hover:bg-primary/10 rounded py-0.5 border border-primary/20" title="Następny krok">
                              <ChevronRight className="h-2.5 w-2.5" /> Dalej
                            </button>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                  {stageDeals.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      Brak szans
                    </div>
                  )}
                  {stageDeals.length > 5 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        const col = columnRefs.current[stage.id];
                        col?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="w-full flex items-center justify-center gap-1 text-[9px] text-muted-foreground hover:text-foreground hover:bg-muted rounded py-1 mt-1 transition-colors"
                    >
                      <ArrowUp className="h-3 w-3" /> Do góry
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* List view with quick filters */}
      {viewMode === "list" && (
        <div className="space-y-3">
          <QuickFilters
            fields={filterFields}
            conditions={filterConditions}
            onChange={setFilterConditions}
          />
          <div className="border border-border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  {[
                    { key: "title", label: "Tytuł", align: "" },
                    { key: "client_name", label: "Klient", align: "" },
                    { key: "stage", label: "Etap", align: "" },
                    { key: "scope", label: "Zakres", align: "" },
                    { key: "value", label: "Wartość", align: "text-right" },
                    { key: "city", label: "Miasto", align: "" },
                    { key: "created_at", label: "Utworzono", align: "" },
                    { key: "next_action_date", label: "Następna akcja", align: "" },
                  ].map(col => (
                    <TableHead
                      key={col.key}
                      className={`cursor-pointer select-none hover:bg-muted/50 transition-colors ${col.align}`}
                      onClick={() => toggleSort(col.key)}
                    >
                      <span className="inline-flex items-center">
                        {col.label}
                        <SortIcon col={col.key} />
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredListDeals.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground text-xs">
                      Brak szans spełniających kryteria filtrów
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredListDeals.map(deal => {
                    const stage = stages.find(s => s.id === deal.pipeline_stage_id);
                    const types = deal.scope_types ?? [];
                    const scopeLabels = types.length > 0
                      ? types.map(id => scopeTypeDefs.find(s => s.id === id)).filter(Boolean)
                      : [{ name: SCOPE_LABELS[deal.scope_type] ?? deal.scope_type, color: "#6b7280" }];

                    return (
                      <TableRow
                        key={deal.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => openDealDetail(deal.id)}
                      >
                        <TableCell className="font-medium">{deal.title}</TableCell>
                        <TableCell>{deal.clients?.name ?? "—"}</TableCell>
                        <TableCell>
                          {stage && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0" style={{ borderColor: stage.color, color: stage.color }}>
                              {stage.name}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            {scopeLabels.map((s: any, idx: number) => (
                              <Badge key={idx} variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: s.color, color: s.color }}>
                                {s.name}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {deal.clients?.city ?? "—"}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(deal.created_at).toLocaleDateString("pl-PL")}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {deal.next_action_date
                            ? new Date(deal.next_action_date).toLocaleDateString("pl-PL")
                            : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
          <div className="text-xs text-muted-foreground">
            {filteredListDeals.length} z {activeDeals.length} szans
            {filterConditions.length > 0 && (
              <Button
                variant="link"
                size="sm"
                className="text-xs h-auto p-0 ml-2"
                onClick={() => setFilterConditions([])}
              >
                Wyczyść filtry
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Dialogs */}
      <NewDealDialog
        open={newDealOpen}
        onOpenChange={setNewDealOpen}
        onCreated={loadDeals}
        firstStageId={firstStage?.id ?? null}
        pipelineId={PIPELINE_ID}
      />
      <DealDetailDialog
        dealId={detailDealId}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onUpdated={() => { if (activeTab === "dotacje") loadDotacjeData(); else loadDeals(); }}
        stages={stages}
        initialTab={activeTab === "dotacje" ? "dotacja" : undefined}
      />

      {/* Lost Reason Dialog */}
      <Dialog open={lostDialogOpen} onOpenChange={setLostDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><XCircle className="h-5 w-5 text-destructive" /> Powód przegranej</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Zaznacz powody rezygnacji klienta:</p>
          <div className="space-y-2">
            {lostReasons.map(r => (
              <label key={r.id} className="flex items-center gap-2.5 cursor-pointer text-sm">
                <Checkbox
                  checked={selectedLostReasons.includes(r.id)}
                  onCheckedChange={(checked) => {
                    setSelectedLostReasons(prev => checked ? [...prev, r.id] : prev.filter(id => id !== r.id));
                  }}
                />
                {r.name}
              </label>
            ))}
          </div>
          <div className="space-y-1 mt-2">
            <label className="text-xs font-semibold text-muted-foreground">Dodatkowe notatki</label>
            <Textarea value={lostNote} onChange={e => setLostNote(e.target.value)} rows={3} placeholder="Opisz szczegółowo powód przegranej..." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLostDialogOpen(false)}>Anuluj</Button>
            <Button variant="destructive" onClick={confirmLostMove}>Oznacz jako przegraną</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Stage Block Dialog */}
      <AlertDialog open={stageBlockDialog.open} onOpenChange={(open) => { if (!open) setStageBlockDialog({ open: false, dealId: "", stageId: "", hasOffers: false }); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Brak zaakceptowanych ofert</AlertDialogTitle>
            <AlertDialogDescription>
              {stageBlockDialog.hasOffers
                ? 'Żadna z ofert nie ma statusu "Zaakceptowana". Wejdź w kartę transakcji, zakładkę Oferty i zaakceptuj właściwą ofertę przed przeniesieniem do tego etapu.'
                : "Ta transakcja nie ma jeszcze żadnych ofert. Dodaj i zaakceptuj ofertę w zakładce Oferty."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            {isAdmin && (
              <AlertDialogAction onClick={confirmForceStageMoveKanban}>
                Przenieś mimo to (Admin)
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Checklist block dialog */}
      <AlertDialog open={checklistBlockDialog.open} onOpenChange={(o) => { if (!o) setChecklistBlockDialog({ open: false, dealId: "", stageId: "", message: "" }); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Checklista nie ukończona</AlertDialogTitle>
            <AlertDialogDescription>{checklistBlockDialog.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            {isAdmin && (
              <AlertDialogAction onClick={confirmForceChecklistMove}>
                Pomiń blokadę (Admin)
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Archive offers dialog */}
      <AlertDialog open={archiveOffersDialog.open} onOpenChange={(o) => { if (!o) setArchiveOffersDialog({ open: false, dealId: "", stageId: "", offerCount: 0 }); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Zarchiwizować pozostałe oferty?</AlertDialogTitle>
            <AlertDialogDescription>
              Transakcja została przeniesiona do etapu „Wstępna akceptacja". 
              Czy chcesz zarchiwizować {archiveOffersDialog.offerCount} niezaakceptowanych ofert?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Nie, pozostaw</AlertDialogCancel>
            <AlertDialogAction onClick={async () => {
              const { dealId } = archiveOffersDialog;
              await supabase
                .from("offers")
                .update({ status: "archived" })
                .eq("deal_id", dealId)
                .neq("status", "accepted")
                .neq("status", "archived");
              setArchiveOffersDialog({ open: false, dealId: "", stageId: "", offerCount: 0 });
              toast({ title: "Oferty zarchiwizowane" });
              loadDeals();
            }}>
              Tak, zarchiwizuj
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Stage Change Confirm Modal */}
      <StageChangeConfirmModal
        open={stageConfirmModal.open}
        onOpenChange={(o) => { if (!o) setStageConfirmModal({ open: false, dealId: "", stageId: "", fromName: "", toName: "", hasAutomations: false }); }}
        fromStageName={stageConfirmModal.fromName}
        toStageName={stageConfirmModal.toName}
        hasAutomations={stageConfirmModal.hasAutomations}
        onConfirm={handleStageConfirm}
      />

      {/* Settlement Checklist Modal (Rozlicz / Zakończ) */}
      <SettlementChecklistModal
        open={!!settlementModalDealId}
        onClose={() => setSettlementModalDealId(null)}
        mode={settlementModalMode}
        onConfirm={async () => {
          if (!settlementModalDealId) return;
          if (settlementModalMode === "rozlicz") {
            await handleRozliczConfirmed(settlementModalDealId);
          } else {
            await handleZakonczConfirmed(settlementModalDealId);
          }
          setSettlementModalDealId(null);
        }}
      />

      {/* Realization status modals */}
      <OnHoldModal open={onHoldModalOpen} onOpenChange={setOnHoldModalOpen} onConfirm={handleOnHoldConfirm} />
      <ReadyToInvoiceModal open={readyToInvoiceModalOpen} onOpenChange={setReadyToInvoiceModalOpen} onConfirm={handleReadyToInvoiceConfirm} />

      {/* Full panel for realization status deals */}
      <FullDialog open={!!fullPanelStatus} onOpenChange={(o) => { if (!o) { setFullPanelStatus(null); setFullPanelSearch(""); } }}>
        <FullDialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <FullDialogHeader>
            <FullDialogTitle className="flex items-center gap-2">
              {fullPanelStatus === "on_hold" ? <><Pause className="h-5 w-5 text-amber-600" /> Montaż na później</> : <><Receipt className="h-5 w-5 text-blue-600" /> Do rozliczenia</>}
            </FullDialogTitle>
          </FullDialogHeader>
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Szukaj po kliencie, tytule..."
              className="pl-9 h-9"
              value={fullPanelSearch}
              onChange={e => { setFullPanelSearch(e.target.value); setFullPanelPage(0); }}
            />
          </div>
          <ScrollArea className="flex-1 -mx-6 px-6">
            {(() => {
              const searchLower = fullPanelSearch.toLowerCase();
              const statusDeals = deals
                .filter(d => !d.is_deferred && activeStages.some(s => s.id === d.pipeline_stage_id) && (d as any).realization_status === fullPanelStatus)
                .filter(d => {
                  if (!searchLower) return true;
                  return (d.clients?.name ?? "").toLowerCase().includes(searchLower) ||
                    d.title.toLowerCase().includes(searchLower);
                })
                .sort((a, b) => {
                  const aDate = (a as any).status_changed_at || a.created_at;
                  const bDate = (b as any).status_changed_at || b.created_at;
                  return new Date(bDate).getTime() - new Date(aDate).getTime();
                });
              const pagedDeals = statusDeals.slice(0, (fullPanelPage + 1) * FULL_PANEL_PAGE_SIZE);
              const hasMore = pagedDeals.length < statusDeals.length;
              return (
                <>
                  <p className="text-xs text-muted-foreground mb-2">{statusDeals.length} transakcji</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Klient</TableHead>
                        <TableHead>Tytuł</TableHead>
                        <TableHead>Zakres</TableHead>
                        <TableHead className="text-right">Kwota</TableHead>
                        <TableHead>Etap</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedDeals.map(deal => {
                        const stage = stages.find(s => s.id === deal.pipeline_stage_id);
                        const types = deal.scope_types ?? [];
                        const scopeLabel = types.length > 0
                          ? types.map(id => scopeTypeDefs.find(s => s.id === id)?.name).filter(Boolean).join(", ")
                          : SCOPE_LABELS[deal.scope_type] ?? deal.scope_type;
                        return (
                          <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setFullPanelStatus(null); setFullPanelSearch(""); openDealDetail(deal.id); }}>
                            <TableCell>{new Date((deal as any).status_changed_at || deal.created_at).toLocaleDateString("pl-PL")}</TableCell>
                            <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                            <TableCell>{deal.title}</TableCell>
                            <TableCell className="text-muted-foreground">{scopeLabel}</TableCell>
                            <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                            <TableCell>
                              {stage && <Badge variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: stage.color, color: stage.color }}>{stage.name}</Badge>}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  {hasMore && (
                    <div className="py-3 text-center">
                      <Button variant="outline" size="sm" onClick={() => setFullPanelPage(p => p + 1)}>
                        Załaduj więcej
                      </Button>
                    </div>
                  )}
                </>
              );
            })()}
          </ScrollArea>
        </FullDialogContent>
      </FullDialog>

      {/* Lost deals modal */}
      <FullDialog open={lostModalOpen} onOpenChange={(o) => { if (!o) { setLostModalOpen(false); setLostModalSearch(""); } }}>
        <FullDialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <FullDialogHeader>
            <FullDialogTitle className="flex items-center gap-2">
              <XCircle className="h-5 w-5 text-destructive" /> Przegrane — {currentYear}
            </FullDialogTitle>
          </FullDialogHeader>
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Szukaj po kliencie, tytule..." className="pl-9 h-9" value={lostModalSearch} onChange={e => { setLostModalSearch(e.target.value); setLostModalPage(0); }} />
          </div>
          <ScrollArea className="flex-1 -mx-6 px-6">
            {(() => {
              const q = lostModalSearch.toLowerCase();
              const filtered = q ? lostDeals.filter(d => (d.clients?.name ?? "").toLowerCase().includes(q) || d.title.toLowerCase().includes(q)) : lostDeals;
              const paged = filtered.slice(0, (lostModalPage + 1) * FULL_PANEL_PAGE_SIZE);
              const hasMore = paged.length < filtered.length;
              return (
                <>
                  <p className="text-xs text-muted-foreground mb-2">{filtered.length} transakcji · {lostTotal.toLocaleString("pl-PL")} PLN</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Klient</TableHead>
                        <TableHead>Tytuł</TableHead>
                        <TableHead className="text-right">Kwota</TableHead>
                        <TableHead>Etap</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paged.map(deal => {
                        const stage = stages.find(s => s.id === deal.pipeline_stage_id);
                        return (
                          <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setLostModalOpen(false); openDealDetail(deal.id); }}>
                            <TableCell>{new Date(deal.created_at).toLocaleDateString("pl-PL")}</TableCell>
                            <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                            <TableCell>{deal.title}</TableCell>
                            <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                            <TableCell>
                              {stage && <Badge variant="outline" className="text-[9px] px-1 py-0" style={{ borderColor: stage.color, color: stage.color }}>{stage.name}</Badge>}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  {hasMore && (
                    <div className="py-3 text-center">
                      <Button variant="outline" size="sm" onClick={() => setLostModalPage(p => p + 1)}>Załaduj więcej</Button>
                    </div>
                  )}
                </>
              );
            })()}
          </ScrollArea>
        </FullDialogContent>
      </FullDialog>

      {/* Deferred deals modal */}
      <FullDialog open={deferredModalOpen} onOpenChange={(o) => { if (!o) { setDeferredModalOpen(false); setDeferredModalSearch(""); } }}>
        <FullDialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <FullDialogHeader>
            <FullDialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" /> Odłożone na później
            </FullDialogTitle>
          </FullDialogHeader>
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Szukaj po kliencie, tytule..." className="pl-9 h-9" value={deferredModalSearch} onChange={e => { setDeferredModalSearch(e.target.value); setDeferredModalPage(0); }} />
          </div>
          <ScrollArea className="flex-1 -mx-6 px-6">
            {(() => {
              const q = deferredModalSearch.toLowerCase();
              const filtered = q ? deferredDeals.filter(d => (d.clients?.name ?? "").toLowerCase().includes(q) || d.title.toLowerCase().includes(q)) : deferredDeals;
              const paged = filtered.slice(0, (deferredModalPage + 1) * FULL_PANEL_PAGE_SIZE);
              const hasMore = paged.length < filtered.length;
              return (
                <>
                  <p className="text-xs text-muted-foreground mb-2">{filtered.length} transakcji · {deferredTotal.toLocaleString("pl-PL")} PLN</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Przypomnienie</TableHead>
                        <TableHead>Klient</TableHead>
                        <TableHead>Tytuł</TableHead>
                        <TableHead className="text-right">Kwota</TableHead>
                        <TableHead>Powód</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paged.map(deal => (
                        <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setDeferredModalOpen(false); openDealDetail(deal.id); }}>
                          <TableCell className={deal.deferred_until && new Date(deal.deferred_until) <= new Date() ? "text-destructive font-medium" : ""}>
                            {deal.deferred_until ? new Date(deal.deferred_until).toLocaleDateString("pl-PL") : "—"}
                          </TableCell>
                          <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                          <TableCell>{deal.title}</TableCell>
                          <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                          <TableCell className="text-muted-foreground max-w-[140px] truncate">{deal.deferred_reason ?? "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {hasMore && (
                    <div className="py-3 text-center">
                      <Button variant="outline" size="sm" onClick={() => setDeferredModalPage(p => p + 1)}>Załaduj więcej</Button>
                    </div>
                  )}
                </>
              );
            })()}
          </ScrollArea>
        </FullDialogContent>
      </FullDialog>

      {/* Completed deals modal */}
      <FullDialog open={completedModalOpen} onOpenChange={(o) => { if (!o) { setCompletedModalOpen(false); setCompletedModalSearch(""); } }}>
        <FullDialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <FullDialogHeader>
            <FullDialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" /> Zakończone
            </FullDialogTitle>
          </FullDialogHeader>
          <div className="relative mb-2">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Szukaj po kliencie, tytule..." className="pl-9 h-9" value={completedModalSearch} onChange={e => { setCompletedModalSearch(e.target.value); setCompletedModalPage(0); }} />
          </div>
          <ScrollArea className="flex-1 -mx-6 px-6">
            {(() => {
              const q = completedModalSearch.toLowerCase();
              const allCompleted = deals
                .filter(d => d.pipeline_stage_id === ZAKONCZONE_STAGE_ID && !d.is_deferred)
                .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
              const filtered = q ? allCompleted.filter(d => (d.clients?.name ?? "").toLowerCase().includes(q) || d.title.toLowerCase().includes(q)) : allCompleted;
              const completedTotal = filtered.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
              const paged = filtered.slice(0, (completedModalPage + 1) * FULL_PANEL_PAGE_SIZE);
              const hasMore = paged.length < filtered.length;
              return (
                <>
                  <p className="text-xs text-muted-foreground mb-2">{filtered.length} transakcji · {completedTotal.toLocaleString("pl-PL")} PLN</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data</TableHead>
                        <TableHead>Klient</TableHead>
                        <TableHead>Tytuł</TableHead>
                        <TableHead>Zakres</TableHead>
                        <TableHead className="text-right">Kwota</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paged.map(deal => {
                        const types = deal.scope_types ?? [];
                        const scopeLabel = types.length > 0
                          ? types.map(id => scopeTypeDefs.find(s => s.id === id)?.name).filter(Boolean).join(", ")
                          : SCOPE_LABELS[deal.scope_type] ?? deal.scope_type;
                        return (
                          <TableRow key={deal.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setCompletedModalOpen(false); openDealDetail(deal.id); }}>
                            <TableCell>{new Date(deal.created_at).toLocaleDateString("pl-PL")}</TableCell>
                            <TableCell className="font-medium">{deal.clients?.name ?? "—"}</TableCell>
                            <TableCell>{deal.title}</TableCell>
                            <TableCell className="text-muted-foreground">{scopeLabel}</TableCell>
                            <TableCell className="text-right">{deal.value ? `${Number(deal.value).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  {hasMore && (
                    <div className="py-3 text-center">
                      <Button variant="outline" size="sm" onClick={() => setCompletedModalPage(p => p + 1)}>Załaduj więcej</Button>
                    </div>
                  )}
                </>
              );
            })()}
          </ScrollArea>
        </FullDialogContent>
      </FullDialog>

      {/* Procurement Modal */}
      {procurementModalDealId && (
        <ProcurementModal
          open={!!procurementModalDealId}
          onClose={() => setProcurementModalDealId(null)}
          dealId={procurementModalDealId}
          onUpdated={loadDeals}
        />
      )}

      {/* Install Window Confirm Modal */}
      {installConfirmModal && (
        <InstallWindowConfirmModal
          open={!!installConfirmModal}
          onClose={() => setInstallConfirmModal(null)}
          initialFrom={installConfirmModal.from}
          initialTo={installConfirmModal.to}
          onConfirm={async (from, to) => {
            const { dealId, nextStageId } = installConfirmModal;
            await supabase.from("deals").update({
              planned_install_from: from,
              planned_install_to: to,
              planned_install_window: "DATE_RANGE",
              install_window_confirmed: true,
            } as any).eq("id", dealId);
            const deal = deals.find(d => d.id === dealId);
            const clientRes = await supabase.from("deals").select("client_id").eq("id", dealId).maybeSingle();
            const desc = `Potwierdzono okno montażu: ${from} – ${to}`;
            await logDealEvent({ dealId, clientId: clientRes?.data?.client_id, eventType: "realization_status" as any, description: desc, userId: user?.id });
            await logTimelineEvent({ eventType: "stage_automation", title: "Potwierdzono termin montażu", description: desc, clientId: clientRes?.data?.client_id, dealId, entityType: "deal", entityId: dealId, userId: user?.id });
            setInstallConfirmModal(null);
            await moveDeal(dealId, nextStageId, "process");
          }}
        />
      )}
    </div>
  );
}
