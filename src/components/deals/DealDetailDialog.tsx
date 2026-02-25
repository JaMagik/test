import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { User, Calendar, Package, Mail, FileText, Plus, Trash2, MessageSquare, MoreVertical, Archive, Clock, Trophy, XCircle, Save, Download, FolderOpen, Image, Paperclip, ClipboardCheck, Landmark, Receipt, History, Activity, GripVertical, ChevronDown, Banknote, FileCheck as FileCheckIcon, Eye, ArrowUpDown, MoveRight, Wrench, Pause, Play, CheckCircle2 } from "lucide-react";
import { OnHoldModal, ReadyToInvoiceModal } from "./RealizationStatusModals";
import ContractSignedModal, { type InstallPlanData, INSTALL_WINDOW_LABELS } from "./ContractSignedModal";
import EditInstallPlanModal from "./EditInstallPlanModal";
import SetInstallWindowModal from "./SetInstallWindowModal";
import { executeContractSigning } from "@/utils/contractSigning";
import { getPriorityConfig } from "@/utils/priorityConfig";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import PdfViewer from "@/components/clients/PdfViewer";
import { ATTACHMENT_CATEGORIES } from "@/components/clients/ClientAttachments";
import { toast } from "@/hooks/use-toast";
import DealAuditTab from "./DealAuditTab";
import DealAuditTemplatesTab from "./DealAuditTemplatesTab";
import DealPrefinancingTab from "./DealPrefinancingTab";
import DealInvoicesTab from "./DealInvoicesTab";
import DealEventsTab from "./DealEventsTab";
import { createAutoTasks, ensureInstallConfirmCall } from "@/utils/stageAutoTasks";
import { runStageAutomation, checkStageBlock } from "@/utils/stageAutomation";
import { useAuth } from "@/contexts/AuthContext";
import { PaymentTypeBadges } from "./NewDealDialog";
import { logDealEvent, EVENT_LABELS, EVENT_ICONS, type DealEventType } from "@/utils/dealEventLogger";
import ActivityQuickButtons from "@/components/activities/ActivityQuickButtons";
import NextActivitiesSection from "@/components/deals/NextActivitiesSection";
import TimelineView from "@/components/timeline/TimelineView";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { syncProcurementItems } from "@/utils/procurementSync";
import ProcurementModal from "./ProcurementModal";
import ProcurementSection from "./ProcurementSection";
import InstallWindowConfirmModal from "./InstallWindowConfirmModal";
import SettlementChecklistModal from "./SettlementChecklistModal";
import DealActivitiesTab from "./DealActivitiesTab";
import DealSubsidyTab from "./DealSubsidyTab";
import DealLastActivitySection from "./DealLastActivitySection";
import GroupedScopeTypePicker from "./GroupedScopeTypePicker";
import DealOffersTab from "./DealOffersTab";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useUserRole } from "@/hooks/useUserRole";
import StageChangeConfirmModal, { type StageChangeMode } from "./StageChangeConfirmModal";
import ClientReactionModal, { type ClientReactionResult } from "@/components/activities/ClientReactionModal";
import { useActivityActions } from "@/hooks/useActivityActions";
import ResumeFromDeferredModal from "./ResumeFromDeferredModal";
import DealConfidencePicker, { type DealConfidence } from "./DealConfidencePicker";

const USER_COLORS = [
  "hsl(210, 70%, 50%)", "hsl(340, 70%, 50%)", "hsl(150, 70%, 40%)",
  "hsl(30, 80%, 50%)", "hsl(270, 60%, 55%)", "hsl(180, 60%, 40%)",
  "hsl(0, 70%, 50%)", "hsl(60, 70%, 40%)", "hsl(120, 50%, 45%)",
  "hsl(300, 60%, 50%)",
];

function getUserColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return USER_COLORS[Math.abs(hash) % USER_COLORS.length];
}




interface DealDetailDialogProps {
  dealId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void;
  stages: { id: string; name: string; color: string; is_win: boolean; is_loss: boolean; sort_order?: number | null }[];
  initialTab?: string;
}

interface CustomFieldDef {
  id: string;
  name: string;
  field_type: string;
  options: any;
  show_inside: boolean;
}

interface ScopeTypeDef {
  id: string;
  name: string;
  color: string;
  scope_group: string;
}

export default function DealDetailDialog({ dealId, open, onOpenChange, onUpdated, stages, initialTab }: DealDetailDialogProps) {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const { canAccessRestrictedStages, hasRole } = useUserRole();
  const navigate = useNavigate();
  const [deal, setDeal] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [newComment, setNewComment] = useState("");
  const [dealItems, setDealItems] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [customFields, setCustomFields] = useState<CustomFieldDef[]>([]);
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [scopeTypeDefs, setScopeTypeDefs] = useState<ScopeTypeDef[]>([]);
  const [clientPhones, setClientPhones] = useState<string[]>([]);
  const [clientEmails, setClientEmails] = useState<string[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [newItemName, setNewItemName] = useState("");
  const [newItemQty, setNewItemQty] = useState("1");
  const [newItemPrice, setNewItemPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);
  const [editingTitleActive, setEditingTitleActive] = useState(false);
  const [reactionModalOpen, setReactionModalOpen] = useState(false);
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [editInstallPlanOpen, setEditInstallPlanOpen] = useState(false);
  const [setInstallWindowOpen, setSetInstallWindowOpen] = useState(false);
  const [onHoldModalOpen, setOnHoldModalOpen] = useState(false);
  const [readyToInvoiceModalOpen, setReadyToInvoiceModalOpen] = useState(false);
  const [procurementModalOpen, setProcurementModalOpen] = useState(false);
  const [installConfirmModal, setInstallConfirmModal] = useState<{ nextStageId: string; from: string | null; to: string | null } | null>(null);
  const [settlementMode, setSettlementMode] = useState<"rozlicz" | "zakoncz" | null>(null);

  // Stage change confirm modal
  const RESTRICTED_STAGE_NAMES = ["Wstępna akceptacja", "Gotowy do podpisania"];
  const [stageConfirmModal, setStageConfirmModal] = useState<{ open: boolean; targetStageId: string; fromName: string; toName: string; hasAutomations: boolean }>({ open: false, targetStageId: "", fromName: "", toName: "", hasAutomations: false });
  const [stageAutomationsCache, setStageAutomationsCache] = useState<Record<string, boolean>>({});

  // Tab counts
  const [activitiesCount, setActivitiesCount] = useState(0);
  const [invoicesCount, setInvoicesCount] = useState(0);

  // Attachments
  const [attachments, setAttachments] = useState<any[]>([]);
  const [attachFilter, setAttachFilter] = useState("all");
  const [attachSortBy, setAttachSortBy] = useState<"date_desc" | "date_asc" | "name_asc" | "name_desc">("date_desc");
  const [uploading, setUploading] = useState(false);
  const [uploadLabel, setUploadLabel] = useState("");
  const [uploadCategory, setUploadCategory] = useState("other");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [attachProfiles, setAttachProfiles] = useState<Record<string, string>>({});
  // Preview
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewPdfData, setPreviewPdfData] = useState<ArrayBuffer | null>(null);
  const [previewMime, setPreviewMime] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState("");

  // Lost reason dialog
  const [lostDialogOpen, setLostDialogOpen] = useState(false);
  const [lostStageId, setLostStageId] = useState<string | null>(null);
  const [lostReasons, setLostReasons] = useState<{ id: string; name: string }[]>([]);
  const [selectedLostReasons, setSelectedLostReasons] = useState<string[]>([]);
  const [lostNote, setLostNote] = useState("");

  // Deferred dialog
  const [deferDialogOpen, setDeferDialogOpen] = useState(false);
  const [deferredReasons, setDeferredReasons] = useState<{ id: string; name: string }[]>([]);
  const [selectedDeferReason, setSelectedDeferReason] = useState<string>("");
  const [deferNote, setDeferNote] = useState("");
  const [deferReminder, setDeferReminder] = useState<string>("14d");
  const [deferCustomDate, setDeferCustomDate] = useState("");
  const [deferDoNotContact, setDeferDoNotContact] = useState(false);

  // Resume modal
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [forcedTab, setForcedTab] = useState<string | undefined>(undefined);

  const [title, setTitle] = useState("");
  const [selectedScopeTypes, setSelectedScopeTypes] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [vatRate, setVatRate] = useState("23");
  const [notes, setNotes] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [nextActionDate, setNextActionDate] = useState("");
  const [stageId, setStageId] = useState("");
  const [source, setSource] = useState("");
  const [paymentTypes, setPaymentTypes] = useState<{ type: string; subtype: string }[]>([]);
  const [dealConfidence, setDealConfidence] = useState<DealConfidence>("MEDIUM");

  const actionsRefresh = () => { loadAll(); setActivityRefreshKey(k => k + 1); onUpdated(); };
  const { applyClientReaction } = useActivityActions(actionsRefresh);

  useEffect(() => {
    if (dealId && open) loadAll();
  }, [dealId, open]);

  // Load automations cache
  useEffect(() => {
    const loadAutoCache = async () => {
      const { data } = await supabase.from("stage_automation_config").select("stage_id").eq("enabled", true);
      const cache: Record<string, boolean> = {};
      (data ?? []).forEach((r: any) => { cache[r.stage_id] = true; });
      setStageAutomationsCache(cache);
    };
    loadAutoCache();
  }, []);

  const loadAll = async () => {
    if (!dealId) return;
    const [dealRes, commentsRes, eventsRes, itemsRes, offersRes, fieldsRes, valuesRes, productsRes, scopeRes, lostReasonsRes, deferReasonsRes, activitiesCountRes, invoicesCountRes] = await Promise.all([
      supabase.from("deals").select("*, clients(id, name, client_type, address, city, postal_code)").eq("id", dealId).maybeSingle(),
      supabase.from("comments").select("*").eq("deal_id", dealId).order("created_at", { ascending: false }),
      supabase.from("events").select("*").eq("deal_id", dealId).order("event_date", { ascending: false }),
      supabase.from("deal_items").select("*, products(name)").eq("deal_id", dealId),
      supabase.from("offers").select("*").eq("deal_id", dealId).order("sort_order").order("created_at", { ascending: false }),
      supabase.from("deal_custom_field_definitions").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("deal_custom_field_values").select("*").eq("deal_id", dealId),
      supabase.from("products").select("id, name, default_price").eq("is_active", true),
      supabase.from("scope_type_definitions").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("lost_reasons").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("deferred_reasons").select("id, name").eq("is_active", true).order("sort_order"),
      supabase.from("activities").select("id", { count: "exact" }).eq("deal_id", dealId).eq("status", "open").not("activity_type", "in", '("status_change","file_upload","system")'),
      supabase.from("invoices").select("id", { count: "exact" }).eq("deal_id", dealId),
    ]);

    if (dealRes.data) {
      setDeal(dealRes.data);
      setTitle(dealRes.data.title);
      setSelectedScopeTypes((dealRes.data as any).scope_types ?? []);
      setValue(dealRes.data.value?.toString() ?? "");
      setVatRate(dealRes.data.vat_rate?.toString() ?? "23");
      setNotes(dealRes.data.notes ?? "");
      setNextAction(dealRes.data.next_action ?? "");
      setNextActionDate(dealRes.data.next_action_date ?? "");
      setStageId(dealRes.data.pipeline_stage_id ?? "");
      setSource(dealRes.data.source ?? "");
      setPaymentTypes(Array.isArray(dealRes.data.payment_type) ? (dealRes.data.payment_type as any[]).map((p: any) => ({ type: p.type ?? "", subtype: p.subtype ?? "" })) : []);
      setDealConfidence(((dealRes.data as any).deal_confidence as DealConfidence) || "MEDIUM");
    }
    setComments(commentsRes.data ?? []);
    // events no longer needed in right panel feed
    setDealItems(itemsRes.data ?? []);
    setOffers(offersRes.data ?? []);
    setCustomFields((fieldsRes.data as any) ?? []);
    setProducts(productsRes.data ?? []);
    setScopeTypeDefs((scopeRes.data as any) ?? []);
    setLostReasons((lostReasonsRes.data as any) ?? []);
    setDeferredReasons((deferReasonsRes.data as any) ?? []);
    setActivitiesCount(activitiesCountRes.count ?? 0);
    setInvoicesCount(invoicesCountRes.count ?? 0);

    // Load client contact info
    if (dealRes.data?.clients?.id) {
      const { data: contacts } = await supabase.from("contacts").select("id").eq("client_id", dealRes.data.clients.id);
      if (contacts && contacts.length > 0) {
        const cIds = contacts.map((c: any) => c.id);
        const [pRes, eRes] = await Promise.all([
          supabase.from("contact_phones").select("phone").in("contact_id", cIds),
          supabase.from("contact_emails").select("email").in("contact_id", cIds),
        ]);
        setClientPhones((pRes.data ?? []).map((p: any) => p.phone));
        setClientEmails((eRes.data ?? []).map((e: any) => e.email));
      } else {
        setClientPhones([]);
        setClientEmails([]);
      }
    }

    const vals: Record<string, string> = {};
    (valuesRes.data ?? []).forEach((v: any) => { vals[v.field_id] = v.value ?? ""; });
    setCustomValues(vals);

    const userIds = [...new Set([
      ...(commentsRes.data ?? []).map((c: any) => c.created_by),
      ...(eventsRes.data ?? []).map((e: any) => e.created_by),
      ...(offersRes.data ?? []).map((o: any) => o.sent_by),
    ].filter(Boolean))];
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name; });
      setProfiles(map);
    }

    // Load attachments (deal + client)
    loadAttachments(dealRes.data?.client_id);
  };

  const loadAttachments = async (clientId?: string) => {
    if (!dealId) return;
    let query = supabase.from("files").select("*").order("created_at", { ascending: false });
    if (clientId) {
      query = query.or(`deal_id.eq.${dealId},client_id.eq.${clientId}`);
    } else {
      query = query.eq("deal_id", dealId);
    }
    if (attachFilter !== "all") {
      query = query.eq("category", attachFilter);
    }
    const { data } = await query;
    setAttachments(data ?? []);

    // load uploader names
    const userIds = [...new Set((data ?? []).map((f: any) => f.uploaded_by).filter(Boolean))];
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", userIds);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name; });
      setAttachProfiles(map);
    }
  };

  useEffect(() => {
    if (dealId && open && deal) {
      loadAttachments(deal.client_id);
    }
  }, [attachFilter]);

  const handleUploadFile = async () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { toast({ title: "Wybierz plik", variant: "destructive" }); return; }
    setUploading(true);
    const path = `deals/${dealId}/${Date.now()}_${file.name}`;
    const { error: storageErr } = await supabase.storage.from("crm-files").upload(path, file);
    if (storageErr) {
      toast({ title: "Błąd uploadu", description: storageErr.message, variant: "destructive" });
      setUploading(false);
      return;
    }
    await supabase.from("files").insert({
      deal_id: dealId,
      client_id: deal?.client_id || null,
      name: file.name,
      storage_path: path,
      mime_type: file.type,
      size_bytes: file.size,
      uploaded_by: user?.id,
      category: uploadCategory,
      label: uploadLabel || file.name,
    } as any);

    setUploading(false);
    setUploadDialogOpen(false);
    setUploadLabel("");
    setUploadCategory("other");
    toast({ title: "Plik dodany" });
    await logDealEvent({ dealId: dealId!, clientId: deal?.client_id, eventType: "attachment_added", description: file.name, userId: user?.id });
    await logTimelineEvent({
      eventType: "document_added",
      title: `Dodano załącznik: ${file.name}`,
      description: `Kategoria: ${uploadCategory}, rozmiar: ${(file.size / 1024).toFixed(0)} KB`,
      clientId: deal?.client_id,
      dealId: dealId!,
      entityType: "document",
      userId: user?.id,
      metadata: { file_name: file.name, category: uploadCategory },
    });
    loadAttachments(deal?.client_id);
  };

  const handleMoveFileCategory = async (file: any, newCategory: string) => {
    const { error } = await supabase.from("files").update({ category: newCategory }).eq("id", file.id);
    if (error) {
      toast({ title: "Błąd przenoszenia", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Przeniesiono do: ${ATTACHMENT_CATEGORIES.find(c => c.value === newCategory)?.label}` });
      loadAttachments(deal?.client_id);
    }
  };

  const handleDeleteFile = async (file: any) => {
    await supabase.storage.from("crm-files").remove([file.storage_path]);
    await supabase.from("files").delete().eq("id", file.id);
    toast({ title: "Plik usunięty" });
    loadAttachments(deal?.client_id);
  };

  const handleDownloadFile = async (file: any) => {
    try {
      const { data, error } = await supabase.storage.from("crm-files").download(file.storage_path);
      if (error) { toast({ title: "Błąd pobierania", description: error.message, variant: "destructive" }); return; }
      if (data) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url; a.download = file.name;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a); URL.revokeObjectURL(url);
      }
    } catch { toast({ title: "Błąd pobierania", variant: "destructive" }); }
  };

  const isImageFile = (mime: string | null) => mime?.startsWith("image/");
  const isPdfFile = (mime: string | null) => mime === "application/pdf";
  const isPreviewable = (mime: string | null) => isImageFile(mime) || isPdfFile(mime);

  const handlePreviewFile = async (file: any) => {
    try {
      const { data, error } = await supabase.storage.from("crm-files").download(file.storage_path);
      if (error) { toast({ title: "Błąd podglądu", description: error.message, variant: "destructive" }); return; }
      if (data) {
        setPreviewMime(file.mime_type);
        setPreviewName(file.label || file.name);
        if (isPdfFile(file.mime_type)) {
          const buf = await data.arrayBuffer();
          setPreviewPdfData(buf);
          setPreviewUrl(null);
        } else {
          setPreviewUrl(URL.createObjectURL(data));
          setPreviewPdfData(null);
        }
        setPreviewOpen(true);
      }
    } catch { toast({ title: "Błąd podglądu", variant: "destructive" }); }
  };


  const handleSaveDeal = async () => {
    if (!dealId) return;
    setSaving(true);
    const { error } = await supabase.from("deals").update({
      title,
      scope_types: selectedScopeTypes,
      value: value ? parseFloat(value) : null,
      vat_rate: vatRate ? parseFloat(vatRate) : 23,
      notes: notes || null,
      pipeline_stage_id: stageId || null,
      source: source || null,
      payment_type: paymentTypes.length > 0 ? paymentTypes : null,
    } as any).eq("id", dealId);

    for (const field of customFields) {
      const val = customValues[field.id] ?? "";
      await supabase.from("deal_custom_field_values").upsert({
        deal_id: dealId,
        field_id: field.id,
        value: val || null,
      }, { onConflict: "deal_id,field_id" });
    }

    setSaving(false);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Zapisano zmiany" });
      onUpdated();
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !dealId) return;
    await supabase.from("comments").insert({ deal_id: dealId, content: newComment, created_by: user?.id });
    await logDealEvent({ dealId, clientId: deal?.client_id, eventType: "comment_added", description: newComment.slice(0, 100), userId: user?.id });
    await logTimelineEvent({
      eventType: "note_added",
      title: "Dodano komentarz",
      description: newComment.slice(0, 200),
      clientId: deal?.client_id,
      dealId,
      entityType: "deal",
      entityId: dealId,
      userId: user?.id,
    });
    setNewComment("");
    loadAll();
  };

  const handleAddItem = async () => {
    if (!newItemName.trim() || !dealId) return;
    await supabase.from("deal_items").insert({
      deal_id: dealId, name: newItemName,
      quantity: parseFloat(newItemQty) || 1,
      unit_price: parseFloat(newItemPrice) || 0,
    });
    setNewItemName(""); setNewItemQty("1"); setNewItemPrice("");
    loadAll();
  };

  const handleDeleteItem = async (itemId: string) => {
    await supabase.from("deal_items").delete().eq("id", itemId);
    loadAll();
  };

  const handleDeleteDeal = async () => {
    if (!dealId) return;
    await supabase.from("deal_items").delete().eq("deal_id", dealId);
    await supabase.from("comments").delete().eq("deal_id", dealId);
    await supabase.from("deal_custom_field_values").delete().eq("deal_id", dealId);
    await supabase.from("deals").delete().eq("id", dealId);
    onOpenChange(false);
    onUpdated();
    toast({ title: "Usunięto szansę sprzedażową" });
  };

  const recalcDealValueFromOffers = async () => {
    if (!dealId) return;
    const { data: allOffers } = await supabase.from("offers").select("total_net, total_gross, status").eq("deal_id", dealId);
    const accepted = (allOffers ?? []).filter((o: any) => o.status === "accepted");
    const totalNet = accepted.reduce((s: number, o: any) => s + (Number(o.total_net) || 0), 0);
    await supabase.from("deals").update({ value: totalNet || null } as any).eq("id", dealId);
    setValue(totalNet ? totalNet.toString() : "");
  };

  const handleOfferSend = async (offer: any) => {
    const prevStatus = offer.status;
    await supabase.from("offers").update({ status: "sent", sent_at: new Date().toISOString(), sent_by: user?.id } as any).eq("id", offer.id);

    // A) History entry for sending
    const oldLabel = prevStatus === "draft" ? "Szkic" : prevStatus;
    const desc = `Oferta ${offer.title}: ${oldLabel} → Wysłane${offer.total_net ? ` (${Number(offer.total_net).toLocaleString("pl-PL")} PLN netto)` : ""}`;
    await logTimelineEvent({ eventType: "offer_sent", title: "Wysłano ofertę", description: desc, clientId: deal?.client_id, dealId: dealId!, entityType: "offer", entityId: offer.id, userId: user?.id, metadata: { offer_id: offer.id, old_status: prevStatus, new_status: "sent" } });

    // B) Follow-up (history entry will come from the activity itself in timeline)
    const followUpDate = new Date(); followUpDate.setDate(followUpDate.getDate() + 3);
    await supabase.from("activities").insert({ deal_id: dealId, client_id: deal?.client_id || null, activity_type: "call" as any, title: `Follow-up: ${offer.title}`, description: "Automatyczny follow-up po wysłaniu oferty", due_date: followUpDate.toISOString().slice(0, 10), status: "open", created_by: user?.id || null, assigned_to: user?.id || null });

    loadAll(); onUpdated();
    toast({ title: "Oferta wysłana", description: "Follow-up zaplanowany za 3 dni" });
  };

  const handleOfferAccept = async (offer: any) => {
    await supabase.from("offers").update({ status: "accepted" }).eq("id", offer.id);
    await recalcDealValueFromOffers();
    await logDealEvent({ dealId: dealId!, clientId: deal?.client_id, eventType: "offer_accepted", description: `${offer.title} (${Number(offer.total_net || 0).toLocaleString("pl-PL")} PLN netto)`, userId: user?.id });
    await logTimelineEvent({ eventType: "offer_accepted", title: "Zaakceptowano ofertę", description: `${offer.title} — ${Number(offer.total_net || 0).toLocaleString("pl-PL")} PLN netto`, clientId: deal?.client_id, dealId: dealId!, entityType: "offer", entityId: offer.id, userId: user?.id });
    await syncProcurementItems(dealId!);
    loadAll(); onUpdated();
    toast({ title: "Oferta zaakceptowana" });
  };

  const handleOfferReject = async (offer: any) => {
    await supabase.from("offers").update({ status: "rejected" }).eq("id", offer.id);
    await recalcDealValueFromOffers();
    await logDealEvent({ dealId: dealId!, clientId: deal?.client_id, eventType: "offer_rejected", description: `${offer.title}`, userId: user?.id });
    await logTimelineEvent({ eventType: "offer_rejected", title: "Odrzucono ofertę", description: offer.title, clientId: deal?.client_id, dealId: dealId!, entityType: "offer", entityId: offer.id, userId: user?.id });
    await syncProcurementItems(dealId!);
    loadAll(); onUpdated();
    toast({ title: "Oferta odrzucona" });
  };

  const handleDeleteOffer = async (offerId: string) => {
    await supabase.from("offers").delete().eq("id", offerId);
    await recalcDealValueFromOffers();
    loadAll();
    onUpdated();
    toast({ title: "Oferta usunięta" });
  };

  // Stage block confirmation dialog state
  const [stageBlockDialog, setStageBlockDialog] = useState<{ open: boolean; targetStageId: string; hasOffers: boolean }>({ open: false, targetStageId: "", hasOffers: false });
  const [checklistBlockDialog, setChecklistBlockDialog] = useState<{ open: boolean; targetStageId: string; message: string }>({ open: false, targetStageId: "", message: "" });

  const requestMoveStage = async (newStageId: string) => {
    const toStage = stages.find(s => s.id === newStageId);
    if (toStage?.is_loss) {
      setLostStageId(newStageId);
      setSelectedLostReasons([]);
      setLostNote("");
      const { data } = await supabase.from("lost_reasons").select("id, name").eq("is_active", true).order("sort_order");
      setLostReasons((data as any) ?? []);
      setLostDialogOpen(true);
    } else if (toStage?.is_win) {
      await handleMoveStage(newStageId, "process");
    } else {
      // Role restriction
      if (RESTRICTED_STAGE_NAMES.includes(toStage?.name ?? "") && !canAccessRestrictedStages) {
        toast({ title: "Brak uprawnień", description: `Przeniesienie do etapu "${toStage?.name}" wymaga roli Kierownika lub Administratora.`, variant: "destructive" });
        return;
      }

      // Checklist blocking
      if (dealId) {
        const blockResult = await checkStageBlock(dealId, newStageId);
        if (blockResult.blocked) {
          setChecklistBlockDialog({ open: true, targetStageId: newStageId, message: blockResult.message || "Checklista nie jest ukończona" });
          return;
        }
      }

      const sortOrder = toStage?.sort_order ?? 0;
      if (sortOrder >= 8) {
        const { data: freshOffers } = await supabase.from("offers").select("id, status").eq("deal_id", dealId);
        const hasAccepted = (freshOffers ?? []).some((o: any) => o.status === "accepted");
        if (!hasAccepted) {
          const hasAnyOffers = (freshOffers ?? []).length > 0;
          setStageBlockDialog({ open: true, targetStageId: newStageId, hasOffers: hasAnyOffers });
          return;
        }
      }

      // Show confirmation modal for dropdown stage change
      const fromStage = stages.find(s => s.id === stageId);
      const hasAutomations = !!stageAutomationsCache[newStageId];
      setStageConfirmModal({
        open: true,
        targetStageId: newStageId,
        fromName: fromStage?.name ?? "—",
        toName: toStage?.name ?? "—",
        hasAutomations,
      });
    }
  };

  const handleStageConfirm = async (mode: StageChangeMode) => {
    const targetId = stageConfirmModal.targetStageId;
    setStageConfirmModal({ open: false, targetStageId: "", fromName: "", toName: "", hasAutomations: false });
    await handleMoveStage(targetId, mode);
  };

  const confirmForceStageMove = async () => {
    const targetId = stageBlockDialog.targetStageId;
    setStageBlockDialog({ open: false, targetStageId: "", hasOffers: false });
    await handleMoveStage(targetId, "correction");
  };

  const confirmForceChecklistMove = async () => {
    const targetId = checklistBlockDialog.targetStageId;
    setChecklistBlockDialog({ open: false, targetStageId: "", message: "" });
    await handleMoveStage(targetId, "correction");
  };

  const confirmLostMove = async () => {
    if (!dealId || !lostStageId) return;
    const reasonNames = selectedLostReasons.map(id => lostReasons.find(r => r.id === id)?.name).filter(Boolean);
    const lostReason = [...reasonNames, lostNote.trim()].filter(Boolean).join("; ");
    await supabase.from("deals").update({ lost_reason: lostReason || null } as any).eq("id", dealId);
    await handleMoveStage(lostStageId, "process");
    setLostDialogOpen(false);
    setLostStageId(null);
  };

  // "Następny krok" — process transition to next stage
  const handleNextStep = async () => {
    if (!dealId || !stageId) return;
    const currentStage = stages.find(s => s.id === stageId);
    if (!currentStage) return;
    const activeStgs = stages.filter(s => !s.is_win && !s.is_loss).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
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
      setChecklistBlockDialog({ open: true, targetStageId: nextStage.id, message: blockResult.message || "Checklista nie jest ukończona" });
      return;
    }

    // Procurement blockers (Realizacja pipeline)
    if (deal?.pipeline_id === "00000000-0000-0000-0000-000000000002") {
      const { data: procItems } = await supabase
        .from("procurement_items")
        .select("id, status")
        .eq("deal_id", dealId)
        .eq("is_active", true);
      const items = procItems ?? [];
      if (items.length > 0) {
        if (currentStage.name === "Do realizacji") {
          const notReady = items.filter(i => i.status === "do_zamowienia");
          if (notReady.length > 0) {
            toast({ title: "Uzupełnij Towar", description: 'Ustaw min. status "Zamówione" dla wszystkich pozycji towaru.', variant: "destructive" });
            setProcurementModalOpen(true);
            return;
          }
        }
        if (currentStage.name === "Zamówienie towaru") {
          const notAvailable = items.filter(i => i.status !== "dostepne" && i.status !== "nie_dotyczy");
          if (notAvailable.length > 0) {
            toast({ title: "Towar niegotowy", description: 'Ustaw status "Dostępne" lub "Nie dotyczy" dla wszystkich pozycji.', variant: "destructive" });
            setProcurementModalOpen(true);
            return;
          }
        }
      }

      // Install window prerequisite: Zamówienie towaru → Planowanie terminu requires dates set
      if (currentStage.name === "Zamówienie towaru") {
        if (!deal?.planned_install_from || !deal?.planned_install_to) {
          toast({
            title: "Brak wstępnego terminu montażu",
            description: 'Ustal okno montażu (daty od-do) przed przejściem do etapu "Planowanie terminu".',
            variant: "destructive",
          });
          setSetInstallWindowOpen(true);
          return;
        }
      }
    }

    // Install window guard (Planowanie terminu → Montaż w toku)
    if (deal?.pipeline_id === "00000000-0000-0000-0000-000000000002" && currentStage.name === "Planowanie terminu") {
      // 1. Block if no dates set
      if (!deal?.planned_install_from || !deal?.planned_install_to) {
        toast({
          title: "Brak okna montażu",
          description: 'Ustal okno montażu (daty od-do) przed przejściem do etapu "Montaż w toku".',
          variant: "destructive",
        });
        setSetInstallWindowOpen(true);
        return;
      }
      // 2. If dates set but not confirmed — show confirm modal
      if (!deal?.install_window_confirmed) {
        setInstallConfirmModal({
          nextStageId: nextStage.id,
          from: deal?.planned_install_from ?? null,
          to: deal?.planned_install_to ?? null,
        });
        return;
      }
      // 3. If confirmed, proceed directly
      await handleMoveStage(nextStage.id, "process");
      return;
    }

    // Stage blocking: require accepted offers
    if ((nextStage.sort_order ?? 0) >= 8) {
      const { data: dealOffers } = await supabase.from("offers").select("id, status").eq("deal_id", dealId);
      const hasAccepted = (dealOffers ?? []).some((o: any) => o.status === "accepted");
      if (!hasAccepted) {
        const hasAnyOffers = (dealOffers ?? []).length > 0;
        setStageBlockDialog({ open: true, targetStageId: nextStage.id, hasOffers: hasAnyOffers });
        return;
      }
    }

    await handleMoveStage(nextStage.id, "process");
  };

  const openDeferDialog = async () => {
    setSelectedDeferReason("");
    setDeferNote("");
    setDeferReminder("14d");
    setDeferCustomDate("");
    setDeferDoNotContact(false);
    const { data } = await supabase.from("deferred_reasons").select("id, name").eq("is_active", true).order("sort_order");
    setDeferredReasons((data as any) ?? []);
    setDeferDialogOpen(true);
  };

  const getDeferDate = (): Date => {
    const now = new Date();
    switch (deferReminder) {
      case "14d": return new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      case "30d": return new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
      case "90d": return new Date(now.getFullYear(), now.getMonth() + 3, now.getDate());
      case "custom": return deferCustomDate ? new Date(deferCustomDate) : new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      default: return new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    }
  };

  const confirmDefer = async () => {
    if (!dealId) return;
    const reasonName = deferredReasons.find(r => r.id === selectedDeferReason)?.name;
    const deferReason = [reasonName, deferNote.trim()].filter(Boolean).join("; ");
    const reminderDate = getDeferDate();

    await supabase.from("deals").update({
      is_deferred: true,
      deferred_until: reminderDate.toISOString(),
      deferred_reason: deferReason || null,
      deferred_from_stage_id: stageId || null,
      do_not_contact: deferDoNotContact,
      do_not_contact_until: deferDoNotContact ? reminderDate.toISOString().slice(0, 10) : null,
    } as any).eq("id", dealId);

    if (user?.id && !deferDoNotContact) {
      await supabase.from("reminders").insert({
        user_id: user.id,
        deal_id: dealId,
        title: `Przypomnienie: ${deal?.title ?? "Szansa"}`,
        remind_at: reminderDate.toISOString(),
      });
    }

    await logTimelineEvent({
      eventType: "deal_deferred",
      title: deferDoNotContact ? "Odłożono na później (Nie kontaktować)" : "Odłożono na później",
      description: `Powód: ${deferReason || "—"}, powrót: ${reminderDate.toLocaleDateString("pl-PL")}${deferDoNotContact ? " · NIE KONTAKTOWAĆ" : ""}`,
      clientId: deal?.client_id,
      dealId: dealId!,
      entityType: "deal",
      entityId: dealId!,
      userId: user?.id,
    });

    setDeferDialogOpen(false);
    onUpdated();
    onOpenChange(false);
    toast({ title: "Szansa odłożona na później", description: `Przypomnienie: ${reminderDate.toLocaleDateString("pl-PL")}${deferDoNotContact ? " · Nie kontaktować" : ""}` });
  };

  const handleMoveStage = async (newStageId: string, mode: StageChangeMode = "correction") => {
    if (!dealId) return;

    if (deal?.is_deferred) {
      await supabase.from("deals").update({ is_deferred: false, deferred_until: null, deferred_reason: null } as any).eq("id", dealId);
      await supabase.from("reminders").delete().eq("deal_id", dealId);
    }

    await supabase.from("deals").update({ pipeline_stage_id: newStageId }).eq("id", dealId);
    setStageId(newStageId);
    
    const toStage = stages.find(s => s.id === newStageId);
    const fromStage = stages.find(s => s.id === stageId);
    const isProcess = mode === "process";

    if (toStage && dealId) {
      const description = isProcess
        ? `Przejście procesowe: ${fromStage?.name ?? "?"} → ${toStage.name}`
        : `Ręczna korekta etapu: ${fromStage?.name ?? "?"} → ${toStage.name}`;

      // Run automations ONLY in process mode
      if (isProcess) {
        await createAutoTasks(dealId, toStage.name, undefined, user?.id);
        await runStageAutomation({
          dealId,
          stageId: newStageId,
          stageName: toStage.name,
          clientId: deal?.client_id,
          userId: user?.id,
          paymentType: deal?.payment_type,
        });
      }

      await logDealEvent({
        dealId,
        clientId: deal?.client_id,
        eventType: "stage_changed",
        description,
        userId: user?.id,
        metadata: { mode, from_stage: fromStage?.name, to_stage: toStage.name },
      });
      await logTimelineEvent({
        eventType: "deal_stage_changed",
        title: description,
        description: `Szansa "${deal?.title || ""}" — ${description}`,
        clientId: deal?.client_id,
        dealId,
        entityType: "deal",
        entityId: dealId,
        userId: user?.id,
        metadata: { mode, from_stage: fromStage?.name, to_stage: toStage.name },
      });
      await supabase.from("activities").insert({
        deal_id: dealId,
        client_id: deal?.client_id || null,
        activity_type: "status_change" as any,
        title: description,
        description: `Szansa "${deal?.title || ""}" — ${description}`,
        created_by: user?.id || null,
      });
    }
    
    const { data: newComments } = await supabase.from("comments").select("*").eq("deal_id", dealId).order("created_at", { ascending: false });
    setComments(newComments ?? []);
    
    const newUserIds = [...new Set((newComments ?? []).map((c: any) => c.created_by).filter(Boolean))];
    if (newUserIds.length > 0) {
      const { data: profs } = await supabase.from("profiles").select("user_id, full_name").in("user_id", newUserIds);
      const map: Record<string, string> = {};
      (profs ?? []).forEach((p: any) => { map[p.user_id] = p.full_name; });
      setProfiles(prev => ({ ...prev, ...map }));
    }

    onUpdated();
    toast({ title: isProcess ? "Przejście procesowe wykonane" : "Etap zmieniony (korekta)" });
  };

  const toggleScopeType = (id: string) => {
    setSelectedScopeTypes(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const totalNet = dealItems.reduce((s, i) => s + (i.quantity * i.unit_price), 0);
  const isImage = (mime: string | null) => mime?.startsWith("image/");

  if (!deal) return null;

  const currentStage = stages.find(s => s.id === stageId);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <DialogTitle className="text-xl flex-1">
              {editingTitleActive ? (
                <Input
                  autoFocus
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  onBlur={() => setEditingTitleActive(false)}
                  onKeyDown={e => { if (e.key === 'Enter') setEditingTitleActive(false); }}
                  className="text-xl font-semibold border-none shadow-none px-0 h-auto focus-visible:ring-1 focus-visible:ring-ring"
                />
              ) : (
                <span
                  className="cursor-pointer hover:text-primary transition-colors"
                  onClick={() => setEditingTitleActive(true)}
                  title="Kliknij aby edytować"
                >
                  {title || "Bez tytułu"}
                </span>
              )}
            </DialogTitle>
            {currentStage && (
              <Popover>
                <PopoverTrigger asChild>
                  <Badge style={{ backgroundColor: currentStage.color, color: "#fff" }} className="cursor-pointer hover:opacity-80 transition-opacity">
                    {currentStage.name} ▾
                  </Badge>
                </PopoverTrigger>
                <PopoverContent className="w-48 p-1" align="start">
                  <div className="text-xs font-medium text-muted-foreground px-2 py-1.5">Przenieś do etapu</div>
                  {stages
                    .filter(s => !s.is_win && !s.is_loss && s.id !== stageId)
                    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                    .map(s => (
                      <button
                        key={s.id}
                        onClick={() => requestMoveStage(s.id)}
                        className="w-full text-left text-sm px-2 py-1.5 rounded-sm hover:bg-muted transition-colors flex items-center gap-2"
                      >
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: s.color || 'hsl(var(--muted-foreground))' }} />
                        {s.name}
                      </button>
                    ))}
                </PopoverContent>
              </Popover>
            )}
            <Badge variant="outline" className="text-[10px] text-muted-foreground">
              <Calendar className="h-3 w-3 mr-1" />
              {new Date(deal.created_at).toLocaleDateString("pl-PL")}
            </Badge>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7 ml-auto mr-6">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => toast({ title: "Archiwizacja", description: "Funkcja w przygotowaniu" })}>
                  <Archive className="h-4 w-4 mr-2" /> Archiwizuj
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={handleDeleteDeal}>
                  <Trash2 className="h-4 w-4 mr-2" /> Usuń
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
            <User className="h-3.5 w-3.5" />
            {deal.clients?.id ? (
              <button
                onClick={() => { onOpenChange(false); navigate(`/clients/${deal.clients.id}`); }}
                className="hover:text-primary hover:underline transition-colors font-medium"
              >
                {deal.clients.name}
              </button>
            ) : (
              <span>Brak klienta</span>
            )}
            <span className="mx-1">•</span>
            <div className="flex gap-1 flex-wrap">
              {selectedScopeTypes.length > 0 ? selectedScopeTypes.map(id => {
                const def = scopeTypeDefs.find(s => s.id === id);
                return def ? (
                  <Badge key={id} variant="outline" className="text-xs" style={{ borderColor: def.color, color: def.color }}>
                    {def.name}
                  </Badge>
                ) : null;
              }) : (
                <Badge variant="outline" className="text-xs">—</Badge>
              )}
            </div>
            {deal.value && <span className="font-semibold text-primary ml-2">{Number(deal.value).toLocaleString("pl-PL")} PLN</span>}
          </div>
          {/* Contact info */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-1">
            {clientPhones.length > 0 && <span>📞 {clientPhones.map((p, i) => (
              <span key={i}>{i > 0 && ", "}<a href={`tel:${p.replace(/\s/g, "")}`} className="hover:text-primary transition-colors">{p}</a></span>
            ))}</span>}
            {clientEmails.length > 0 && <span>✉️ {clientEmails.map((e, i) => (
              <span key={i}>{i > 0 && ", "}<a href={`mailto:${e}`} className="hover:text-primary transition-colors">{e}</a></span>
            ))}</span>}
            {deal.clients?.address && <span>📍 {[deal.clients.address, deal.clients.postal_code, deal.clients.city].filter(Boolean).join(", ")}</span>}
          </div>
        </DialogHeader>

        {/* Negotiation confidence picker */}
        {currentStage?.name?.toLowerCase().includes("negocjacje") && (
          <div className="flex items-center gap-3 px-1 py-1.5">
            <DealConfidencePicker
              dealId={dealId!}
              clientId={deal?.client_id}
              value={dealConfidence}
              onChange={setDealConfidence}
            />
          </div>
        )}

        {/* New offer in progress badge */}
        {(deal as any)?.new_offer_in_progress && (
          <div className="flex items-center gap-2 px-1">
            <Badge className="text-xs bg-amber-500/10 text-amber-700 border-amber-500/30">
              📝 W trakcie: nowa oferta
            </Badge>
          </div>
        )}

        {/* Realization: Install window box + priority */}
        {deal?.pipeline_id === "00000000-0000-0000-0000-000000000002" && (() => {
          const prio = getPriorityConfig(deal.realization_priority);
          const hasFrom = !!deal.planned_install_from;
          const hasTo = !!deal.planned_install_to;
          const hasDates = hasFrom || hasTo;
          const isConfirmed = !!deal.install_window_confirmed;
          const isPlanowanie = currentStage?.name === "Planowanie terminu";
          const isZamowienieTowaru = currentStage?.name === "Zamówienie towaru";
          const showInstallWindowButton = isPlanowanie || isZamowienieTowaru;

          return (
            <div className="flex items-center gap-2 flex-wrap">
              {/* Priority chip */}
              <button
                onClick={() => setEditInstallPlanOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-border bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
              >
                <span className={`h-2 w-2 rounded-full shrink-0 ${prio.dotClass}`} />
                <span className={prio.textClass}>{prio.label}</span>
              </button>

              {/* Install window box */}
              {hasDates ? (
                <button
                  onClick={() => setSetInstallWindowOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-border bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                >
                  <Calendar className="h-3 w-3 text-primary shrink-0" />
                  <span className="text-muted-foreground">
                    {hasFrom ? new Date(deal.planned_install_from).toLocaleDateString("pl-PL") : "?"} – {hasTo ? new Date(deal.planned_install_to).toLocaleDateString("pl-PL") : "?"}
                  </span>
                  <Badge
                    variant="outline"
                    className={`text-[9px] px-1.5 py-0 ml-0.5 ${
                      isConfirmed
                        ? "border-green-500/50 text-green-600 bg-green-500/5"
                        : "border-amber-500/50 text-amber-600 bg-amber-500/5"
                    }`}
                  >
                    {isConfirmed ? "Potwierdzone" : "Do potwierdzenia"}
                  </Badge>
                </button>
              ) : (
                <button
                  onClick={() => setSetInstallWindowOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-destructive/30 bg-destructive/5 hover:bg-destructive/10 transition-colors cursor-pointer text-destructive"
                >
                  <Calendar className="h-3 w-3 shrink-0" />
                  Brak ustalonego terminu montażu
                </button>
              )}

              {/* "Potwierdź termin" button — when dates set but not confirmed */}
              {hasDates && !isConfirmed && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1 text-xs h-7 border-green-500/30 text-green-600 hover:bg-green-500/10"
                  onClick={async () => {
                    await supabase.from("deals").update({ install_window_confirmed: true } as any).eq("id", dealId);
                    await ensureInstallConfirmCall({
                      dealId: dealId!,
                      installFrom: deal.planned_install_from,
                      confirmed: true,
                      userId: user?.id,
                      clientId: deal?.client_id,
                    });
                    await logTimelineEvent({
                      eventType: "stage_automation",
                      title: "Potwierdzono termin montażu",
                      description: `Okno: ${new Date(deal.planned_install_from).toLocaleDateString("pl-PL")} – ${new Date(deal.planned_install_to).toLocaleDateString("pl-PL")}`,
                      clientId: deal?.client_id,
                      dealId: dealId!,
                      entityType: "deal",
                      entityId: dealId!,
                      userId: user?.id,
                    });
                    toast({ title: "Termin montażu potwierdzony" });
                    loadAll();
                    onUpdated();
                  }}
                >
                  <CheckCircle2 className="h-3 w-3" /> Potwierdź termin
                </Button>
              )}

              {/* "Ustal okno montażu" button — prominent in Zamówienie towaru & Planowanie terminu */}
              {showInstallWindowButton && !hasDates && (
                <Button variant="outline" size="sm" className="gap-1 text-xs h-7" onClick={() => setSetInstallWindowOpen(true)}>
                  <Calendar className="h-3 w-3" /> Ustal okno montażu
                </Button>
              )}

              {deal.planned_install_note && (
                <span className="text-[10px] text-muted-foreground italic truncate max-w-[200px]">{deal.planned_install_note}</span>
              )}
            </div>
          );
        })()}

        {/* Realization status chip + actions */}
        {deal?.pipeline_id === "00000000-0000-0000-0000-000000000002" && (() => {
          const rs = (deal as any).realization_status || "active";
          const isOnHoldOverdue = rs === "on_hold" && (deal as any).on_hold_until && new Date((deal as any).on_hold_until) < new Date();
          return (
            <div className="flex items-center gap-2 flex-wrap">
              {rs === "on_hold" && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${isOnHoldOverdue ? "bg-destructive/10 text-destructive border border-destructive/30" : "bg-amber-500/10 text-amber-600 border border-amber-500/30"}`}>
                        <Pause className="h-3 w-3" /> Montaż na później{isOnHoldOverdue && " ⚠"}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-[250px] text-xs space-y-0.5">
                      {(deal as any).on_hold_reason && <div><strong>Powód:</strong> {(deal as any).on_hold_reason}</div>}
                      {(deal as any).on_hold_until && <div><strong>Przypomnij:</strong> {new Date((deal as any).on_hold_until).toLocaleDateString("pl-PL")}</div>}
                      {(deal as any).on_hold_note && <div><strong>Notatka:</strong> {(deal as any).on_hold_note}</div>}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
              {rs === "ready_to_invoice" && (
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium bg-blue-500/10 text-blue-600 border border-blue-500/30">
                  <Receipt className="h-3 w-3" /> Do rozliczenia
                </span>
              )}
              {rs !== "active" && (
                <Button variant="outline" size="sm" className="gap-1 text-xs h-7" onClick={async () => {
                  await supabase.from("deals").update({ realization_status: "active", on_hold_reason: null, on_hold_until: null, on_hold_note: null, ready_to_invoice_note: null, status_changed_at: new Date().toISOString(), status_changed_by: user?.id } as any).eq("id", dealId);
                  await logDealEvent({ dealId: dealId!, clientId: deal?.client_id, eventType: "deal_created" as any, description: "Realizacja: Wznowiono", userId: user?.id });
                  await logTimelineEvent({ eventType: "stage_automation", title: "Wznowiono realizację", description: "Status: Aktywne", clientId: deal?.client_id, dealId: dealId!, entityType: "deal", entityId: dealId!, userId: user?.id });
                  loadAll(); onUpdated();
                  toast({ title: "Wznowiono realizację" });
                }}>
                  <Play className="h-3 w-3" /> Wznów realizację
                </Button>
              )}
            </div>
          );
        })()}

        <div className="flex items-center gap-2 flex-wrap">
          <ActivityQuickButtons clientId={deal?.client_id} dealId={dealId} onCreated={() => { loadAll(); setActivityRefreshKey(k => k + 1); }} stageSortOrder={stages.find(s => s.id === stageId)?.sort_order} />
          <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setReactionModalOpen(true)}>
            <MessageSquare className="h-3.5 w-3.5" /> Reakcja klienta
          </Button>
        </div>

        {/* Stage action buttons — stage-dependent for Realizacja */}
        <div className="flex gap-1.5 flex-wrap shrink-0">
          {deal?.pipeline_id === "00000000-0000-0000-0000-000000000002" ? (
            <>
              {(() => {
                const stageName = currentStage?.name;
                const isZakonczone = currentStage?.is_win;
                const isDoRozliczenia = stageName === "Do rozliczenia";
                const isMontazWToku = stageName === "Montaż w toku";

                if (isZakonczone) return null;

                return (
                  <>
                    {/* Na później — only etapy 1-3: Do realizacji, Zamówienie towaru, Planowanie terminu */}
                    {!isDoRozliczenia && !isMontazWToku && (
                      <button onClick={() => setOnHoldModalOpen(true)} className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/30 hover:bg-amber-500/20 transition-colors flex items-center gap-1">
                        <Pause className="h-3 w-3" /> Na później
                      </button>
                    )}
                    {/* Rozlicz — tylko Montaż w toku → otwiera checklistę rozliczenia */}
                    {isMontazWToku && (
                      <button onClick={() => setSettlementMode("rozlicz")} className="text-xs px-2.5 py-1 rounded-full bg-blue-500/10 text-blue-600 border border-blue-500/30 hover:bg-blue-500/20 transition-colors flex items-center gap-1">
                        <Receipt className="h-3 w-3" /> Rozlicz
                      </button>
                    )}
                    {isDoRozliczenia && (
                      <button onClick={() => setSettlementMode("zakoncz")} className="text-xs px-2.5 py-1 rounded-full bg-green-500/10 text-green-600 border border-green-500/30 hover:bg-green-500/20 transition-colors flex items-center gap-1 font-medium">
                        <CheckCircle2 className="h-3 w-3" /> Zakończ
                      </button>
                    )}
                    {!isMontazWToku && !isDoRozliczenia && (
                      <button onClick={handleNextStep} className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 transition-colors flex items-center gap-1 font-medium">
                        <ChevronDown className="h-3 w-3 rotate-[-90deg]" /> Następny krok
                      </button>
                    )}
                  </>
                );
              })()}
            </>
          ) : (
            <>
              <button onClick={openDeferDialog} className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/30 hover:bg-amber-500/20 transition-colors flex items-center gap-1">
                <Clock className="h-3 w-3" /> Na później
              </button>
              {deal?.is_deferred && (
                <button onClick={() => setResumeModalOpen(true)} className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 transition-colors flex items-center gap-1 font-medium">
                  <Play className="h-3 w-3" /> Wznów teraz
                </button>
              )}
              {!deal?.is_deferred && (
                <button onClick={handleNextStep} className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/30 hover:bg-primary/20 transition-colors flex items-center gap-1 font-medium">
                  <ChevronDown className="h-3 w-3 rotate-[-90deg]" /> Następny krok
                </button>
              )}
              {stages.filter(s => s.is_win).map(s => (
                <button key={s.id} onClick={() => requestMoveStage(s.id)} className="text-xs px-2.5 py-1 rounded-full bg-success/10 text-success border border-success/30 hover:bg-success/20 transition-colors flex items-center gap-1">
                  <Trophy className="h-3 w-3" /> {s.name}
                </button>
              ))}
              {stages.filter(s => s.is_loss).map(s => (
                <button key={s.id} onClick={() => requestMoveStage(s.id)} className="text-xs px-2.5 py-1 rounded-full bg-destructive/10 text-destructive border border-destructive/30 hover:bg-destructive/20 transition-colors flex items-center gap-1">
                  <XCircle className="h-3 w-3" /> {s.name}
                </button>
              ))}
              {(hasRole("admin", "project_manager", "office") || isAdmin) && (
                <button
                  onClick={() => {
                    if (currentStage?.name !== "Gotowy do podpisania") {
                      toast({ title: "Niedostępne", description: `Transakcja znajduje się na etapie „${currentStage?.name ?? "?"}". Przenieś ją do etapu „Gotowy do podpisania", aby podpisać umowę.`, variant: "destructive" });
                      return;
                    }
                    setContractModalOpen(true);
                  }}
                  className={`text-xs px-2.5 py-1 rounded-full border flex items-center gap-1 font-medium transition-colors ${currentStage?.name === "Gotowy do podpisania" ? "bg-success/10 text-success border-success/30 hover:bg-success/20" : "bg-muted text-muted-foreground border-border hover:bg-muted/80 cursor-not-allowed opacity-60"}`}
                >
                  <FileCheckIcon className="h-3 w-3" /> Umowa podpisana
                </button>
              )}
            </>
          )}
        </div>

        {/* Two-column layout */}
        <div className="flex gap-4 mt-2 flex-1 min-h-0 overflow-hidden">
          {/* LEFT COLUMN - Tabs */}
          <div className="flex-[3] min-w-0 flex flex-col min-h-0">
            <Tabs defaultValue={forcedTab || initialTab || "info"} key={`${dealId}-${initialTab}-${forcedTab}`} className="flex flex-col flex-1 min-h-0">
              <TabsList className="flex w-full overflow-x-auto shrink-0 h-9 bg-muted/50 border border-border/60 rounded-lg p-0.5 gap-0.5">
                <TabsTrigger value="info" className="gap-1.5 text-xs flex-shrink-0 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:font-medium">
                  <FileText className="h-3.5 w-3.5" /> Info
                </TabsTrigger>
                <TabsTrigger value="activities" className="gap-1.5 text-xs flex-shrink-0 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:font-medium">
                  <Activity className="h-3.5 w-3.5" /> Działania
                  {activitiesCount > 0 && (
                    <span className="ml-0.5 bg-primary text-primary-foreground rounded-full px-1.5 py-0 text-[10px] font-bold leading-4 min-w-[16px] text-center">
                      {activitiesCount}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="attachments" className="gap-1.5 text-xs flex-shrink-0 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:font-medium">
                  <Paperclip className="h-3.5 w-3.5" /> Załączniki
                  {(attachments.length + invoicesCount) > 0 && (
                    <span className="ml-0.5 bg-primary text-primary-foreground rounded-full px-1.5 py-0 text-[10px] font-bold leading-4 min-w-[16px] text-center">
                      {attachments.length + invoicesCount}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="offers" className="gap-1.5 text-xs flex-shrink-0 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:font-medium">
                  <FileText className="h-3.5 w-3.5" /> Oferty
                  {offers.length > 0 && (
                    <span className="ml-0.5 bg-primary text-primary-foreground rounded-full px-1.5 py-0 text-[10px] font-bold leading-4 min-w-[16px] text-center">
                      {offers.length}
                    </span>
                  )}
                </TabsTrigger>
                {/* Dotacja tab — only for dotacja deals */}
                {(() => {
                  const pts = Array.isArray(deal?.payment_type) ? deal.payment_type : [];
                  const hasDotacja = pts.some((p: any) => p.type === "dotacja");
                  return hasDotacja ? (
                    <TabsTrigger value="subsidy" className="gap-1.5 text-xs flex-shrink-0 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:font-medium">
                      <Landmark className="h-3.5 w-3.5" /> Dotacja
                    </TabsTrigger>
                  ) : null;
                })()}
                <TabsTrigger value="history" className="gap-1.5 text-xs flex-shrink-0 h-8 rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:font-medium">
                  <History className="h-3.5 w-3.5" /> Historia
                </TabsTrigger>
              </TabsList>
              <div className="flex-1 min-h-0 overflow-y-auto">

              {/* Next Activities Section */}
              <TabsContent value="info" className="space-y-4 mt-4">
                {/* Towar / Zamówienia section — only for Realizacja pipeline */}
                {deal?.pipeline_id === "00000000-0000-0000-0000-000000000002" && (
                  <ProcurementSection dealId={dealId!} refreshKey={activityRefreshKey} onRefresh={() => { loadAll(); setActivityRefreshKey(k => k + 1); }} alwaysShow />
                )}
                <NextActivitiesSection dealId={dealId} clientId={deal?.client_id} refreshKey={activityRefreshKey} onRefresh={() => { loadAll(); setActivityRefreshKey(k => k + 1); onUpdated(); }} isRealizacja={deal?.pipeline_id === "00000000-0000-0000-0000-000000000002"} stageSortOrder={stages.find(s => s.id === stageId)?.sort_order} />
                <DealLastActivitySection dealId={dealId} refreshKey={activityRefreshKey} onOpenHistory={() => {
                  const historyTab = document.querySelector('[data-value="history"]') as HTMLElement;
                  historyTab?.click();
                }} />
                <div className="grid grid-cols-2 gap-3">
                  {/* Scope types */}
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Typ zakresu</Label>
                    <div className="flex items-center gap-1.5 p-2 border rounded-lg min-h-[38px] flex-wrap">
                      {selectedScopeTypes.length > 0 ? selectedScopeTypes.map(id => {
                        const st = scopeTypeDefs.find(s => s.id === id);
                        if (!st) return null;
                        return (
                          <Badge key={id} variant="secondary" className="text-xs gap-1 cursor-pointer hover:opacity-70" onClick={() => toggleScopeType(id)}>
                            <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                            {st.name}
                          </Badge>
                        );
                      }) : <span className="text-xs text-muted-foreground">Brak</span>}
                      <GroupedScopeTypePicker
                        scopeTypeDefs={scopeTypeDefs as any}
                        selectedScopeTypes={selectedScopeTypes}
                        onToggle={toggleScopeType}
                        compact
                      />
                    </div>
                  </div>
                  {/* Payment type - same style as scope types */}
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Typ finansowania</Label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {/* Gotówka tile */}
                      <button
                        type="button"
                        onClick={() => setPaymentTypes([{ type: "gotowka", subtype: "" }])}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs transition-all text-left ${
                          paymentTypes.some(p => p.type === "gotowka")
                            ? "border-green-500/50 bg-green-500/5 ring-1 ring-green-500/20"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <Banknote className={`h-4 w-4 shrink-0 ${paymentTypes.some(p => p.type === "gotowka") ? "text-green-600" : "text-muted-foreground"}`} />
                        <span className={paymentTypes.some(p => p.type === "gotowka") ? "font-medium text-green-700" : "text-muted-foreground"}>Gotówka</span>
                      </button>
                      {/* Dotacja tile */}
                      <button
                        type="button"
                        onClick={() => setPaymentTypes([{ type: "dotacja", subtype: "" }])}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs transition-all text-left ${
                          paymentTypes.some(p => p.type === "dotacja")
                            ? "border-blue-500/50 bg-blue-500/5 ring-1 ring-blue-500/20"
                            : "border-border hover:bg-muted/50"
                        }`}
                      >
                        <FileCheckIcon className={`h-4 w-4 shrink-0 ${paymentTypes.some(p => p.type === "dotacja") ? "text-blue-600" : "text-muted-foreground"}`} />
                        <span className={paymentTypes.some(p => p.type === "dotacja") ? "font-medium text-blue-700" : "text-muted-foreground"}>Dotacja</span>
                      </button>
                    </div>
                    {/* Dotacja subtypes */}
                    {paymentTypes.some(p => p.type === "dotacja") && (
                      <div className="flex gap-1.5 pl-0.5">
                        {[
                          { value: "pit", label: "PIT" },
                          { value: "prefinansowanie", label: "Prefinansowanie" },
                        ].map(sub => {
                          const isActive = paymentTypes[0]?.subtype === sub.value;
                          return (
                            <button
                              key={sub.value}
                              type="button"
                              onClick={() => setPaymentTypes([{ type: "dotacja", subtype: sub.value }])}
                              className={`text-[11px] px-2.5 py-1 rounded-md border transition-all ${
                                isActive
                                  ? "border-blue-500/50 bg-blue-500/10 text-blue-700 font-medium"
                                  : "border-border text-muted-foreground hover:bg-muted/50"
                              }`}
                            >
                              {sub.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {paymentTypes.length > 0 && (
                      <button className="text-[10px] text-muted-foreground hover:text-destructive transition-colors" onClick={() => setPaymentTypes([])}>
                        Wyczyść wybór
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Wartość netto (PLN)</Label>
                    <Input type="number" value={value} onChange={e => setValue(e.target.value)} />
                    {value && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">
                        Brutto: {(parseFloat(value) * (1 + parseFloat(vatRate) / 100)).toLocaleString("pl-PL", { minimumFractionDigits: 2 })} PLN
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Stawka VAT</Label>
                    <Select value={vatRate} onValueChange={setVatRate}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">0%</SelectItem>
                        <SelectItem value="8">8%</SelectItem>
                        <SelectItem value="23">23%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Pozyskany z</Label>
                    <Select value={source} onValueChange={setSource}>
                      <SelectTrigger><SelectValue placeholder="Wybierz..." /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="biuro">Był w biurze</SelectItem>
                        <SelectItem value="telefon">Telefon</SelectItem>
                        <SelectItem value="polecenie">Z polecenia</SelectItem>
                        <SelectItem value="internet">Internet</SelectItem>
                        <SelectItem value="targi">Targi</SelectItem>
                        <SelectItem value="inne">Inne</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>


                </div>

                {/* Custom fields */}
                {customFields.filter(f => f.show_inside).length > 0 && (
                  <>
                    <Separator />
                    <h4 className="text-sm font-semibold text-muted-foreground">Pola niestandardowe</h4>
                    <div className="grid grid-cols-2 gap-3">
                      {customFields.filter(f => f.show_inside).map(field => (
                        <div key={field.id} className="space-y-1">
                          <Label className="text-xs text-muted-foreground">{field.name}</Label>
                          {field.field_type === "text" && (
                            <Input value={customValues[field.id] ?? ""} onChange={e => setCustomValues(v => ({ ...v, [field.id]: e.target.value }))} />
                          )}
                          {field.field_type === "number" && (
                            <Input type="number" value={customValues[field.id] ?? ""} onChange={e => setCustomValues(v => ({ ...v, [field.id]: e.target.value }))} />
                          )}
                          {field.field_type === "date" && (
                            <Input type="date" value={customValues[field.id] ?? ""} onChange={e => setCustomValues(v => ({ ...v, [field.id]: e.target.value }))} />
                          )}
                          {field.field_type === "select" && (
                            <Select value={customValues[field.id] ?? ""} onValueChange={val => setCustomValues(v => ({ ...v, [field.id]: val }))}>
                              <SelectTrigger><SelectValue placeholder="Wybierz..." /></SelectTrigger>
                              <SelectContent>
                                {(Array.isArray(field.options) ? field.options : []).map((opt: any, i: number) => (
                                  <SelectItem key={i} value={typeof opt === "string" ? opt : opt.value}>{typeof opt === "string" ? opt : opt.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                          {field.field_type === "checkbox" && (
                            <div className="flex items-center gap-2 pt-1">
                              <Checkbox checked={customValues[field.id] === "true"} onCheckedChange={c => setCustomValues(v => ({ ...v, [field.id]: c ? "true" : "false" }))} />
                              <span className="text-sm">{customValues[field.id] === "true" ? "Tak" : "Nie"}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}

                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Notatki</Label>
                  <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
                </div>

                <Button onClick={handleSaveDeal} disabled={saving} className="w-full gap-2">
                  <Save className="h-4 w-4" /> {saving ? "Zapisuję..." : "Zapisz zmiany"}
                </Button>
              </TabsContent>

              {/* TAB: Products */}
              <TabsContent value="products" className="space-y-4 mt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nazwa</TableHead>
                      <TableHead className="w-20">Ilość</TableHead>
                      <TableHead className="w-28">Cena netto</TableHead>
                      <TableHead className="w-28">Wartość</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dealItems.map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell>{Number(item.unit_price).toLocaleString("pl-PL")} PLN</TableCell>
                        <TableCell className="font-semibold">{(item.quantity * item.unit_price).toLocaleString("pl-PL")} PLN</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDeleteItem(item.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {dealItems.length === 0 && (
                      <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-4">Brak pozycji</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>

                <div className="p-3 bg-muted/50 rounded-lg text-right">
                  <span className="text-sm text-muted-foreground">Suma netto: </span>
                  <span className="text-lg font-bold text-primary">{totalNet.toLocaleString("pl-PL")} PLN</span>
                </div>

                <Separator />
                <h4 className="text-sm font-semibold">Dodaj pozycję</h4>
                <div className="flex gap-2 items-end">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs">Nazwa</Label>
                    <Input value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="Nazwa produktu/usługi" />
                  </div>
                  <div className="w-20 space-y-1">
                    <Label className="text-xs">Ilość</Label>
                    <Input type="number" value={newItemQty} onChange={e => setNewItemQty(e.target.value)} />
                  </div>
                  <div className="w-28 space-y-1">
                    <Label className="text-xs">Cena netto</Label>
                    <Input type="number" value={newItemPrice} onChange={e => setNewItemPrice(e.target.value)} />
                  </div>
                  <Button onClick={handleAddItem} disabled={!newItemName.trim()} className="gap-1">
                    <Plus className="h-4 w-4" /> Dodaj
                  </Button>
                </div>

                {products.length > 0 && (
                  <>
                    <h4 className="text-sm font-semibold mt-2">Lub z katalogu</h4>
                    <div className="flex gap-1.5 flex-wrap">
                      {products.slice(0, 10).map(p => (
                        <button key={p.id} onClick={() => { setNewItemName(p.name); setNewItemPrice(p.default_price?.toString() ?? ""); }} className="text-xs px-2.5 py-1 rounded-full border border-border hover:bg-muted transition-colors">
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </TabsContent>

              {/* TAB: Activities */}
              <TabsContent value="activities">
                <DealActivitiesTab
                  dealId={dealId!}
                  clientId={deal?.client_id}
                  onActivityChanged={() => { loadAll(); setActivityRefreshKey(k => k + 1); onUpdated(); }}
                  stageSortOrder={stages.find(s => s.id === stageId)?.sort_order}
                />
              </TabsContent>

              {/* TAB: Attachments — dwupanelowy układ: lewa nav + prawa treść */}
              <TabsContent value="attachments" className="mt-0">
                <div className="flex gap-0 h-full min-h-[400px]">
                  {/* LEFT NAV — kategorie */}
                  <div className="w-36 flex-shrink-0 border-r border-border/50 pr-2 py-2 space-y-0.5">
                    {ATTACHMENT_CATEGORIES.map(cat => {
                      const catFiles = attachments.filter(f => f.category === cat.value);
                      const count = cat.value === "offers" ? offers.length
                        : cat.value === "invoices" ? invoicesCount
                        : catFiles.length;
                      const isActive = (attachFilter === "all" ? "projects" : attachFilter) === cat.value;
                      return (
                        <button
                          key={cat.value}
                          onClick={() => setAttachFilter(cat.value)}
                          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left transition-colors text-xs ${
                            isActive
                              ? "bg-primary text-primary-foreground font-semibold"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          }`}
                        >
                          <span>{cat.icon}</span>
                          <span className="flex-1 truncate">{cat.label}</span>
                          {count > 0 && (
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isActive ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted-foreground/20 text-muted-foreground"}`}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* RIGHT PANEL — zawartość aktywnej kategorii */}
                  <div className="flex-1 min-w-0 pl-4 py-2 overflow-y-auto">
                    {(() => {
                      const activeKey = attachFilter === "all" ? "projects" : attachFilter;
                      const catFiles = attachments.filter(f => f.category === activeKey);

                      if (activeKey === "offers") return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Oferty</span>
                            <div className="flex gap-1.5">
                              <Button variant="outline" size="sm" className="h-6 text-[10px] gap-1 px-2" onClick={async () => {
                                if (!dealId) return;
                                await supabase.from("offers").insert({ deal_id: dealId, title: `Oferta - ${deal.title}`, status: "draft", items: [], sort_order: offers.length } as any);
                                await logDealEvent({ dealId, clientId: deal?.client_id, eventType: "offer_created", description: `Oferta - ${deal.title}`, userId: user?.id });
                                loadAll(); toast({ title: "Oferta dodana" });
                              }}>
                                <Plus className="h-3 w-3" /> Nowa oferta
                              </Button>
                              <Button size="sm" className="h-6 text-[10px] gap-1 px-2" onClick={() => { onOpenChange(false); navigate(`/offers/generator?deal_id=${dealId}`); }}>
                                <FileText className="h-3 w-3" /> Generator KAMAN
                              </Button>
                            </div>
                          </div>
                          {offers.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center">
                              <span className="text-2xl mb-2">📄</span>
                              <p className="text-sm text-muted-foreground">Brak ofert</p>
                              <p className="text-xs text-muted-foreground mt-0.5">Dodaj pierwszą ofertę lub użyj Generatora KAMAN</p>
                            </div>
                          ) : (
                             <div className="space-y-1.5">
                               {offers.map(o => {
                                 const statusMap: Record<string, { label: string; variant: string }> = {
                                   draft: { label: "Szkic", variant: "secondary" },
                                   sent: { label: "Wysłana", variant: "outline" },
                                   accepted: { label: "Zaakceptowana", variant: "default" },
                                   rejected: { label: "Odrzucona", variant: "destructive" },
                                 };
                                 const st = statusMap[o.status] ?? statusMap.draft;
                                 const sentByName = o.sent_by ? (profiles[o.sent_by] || "Użytkownik") : null;
                                 return (
                                   <div key={o.id} className="flex items-center gap-2.5 py-2 px-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors">
                                     <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                     <div className="flex-1 min-w-0">
                                       <div className="text-sm font-medium truncate">{o.title}</div>
                                       <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground mt-0.5 flex-wrap">
                                         <span>v{o.version}</span>
                                         <span>·</span>
                                         <span>{new Date(o.created_at).toLocaleDateString("pl-PL")}</span>
                                         {o.total_net != null && <><span>·</span><span className="font-semibold text-foreground">{Number(o.total_net).toLocaleString("pl-PL")} PLN netto</span></>}
                                         {o.sent_at && <><span>·</span><span>Wysłana {new Date(o.sent_at).toLocaleDateString("pl-PL")}</span></>}
                                         {sentByName && <><span>·</span><span>przez {sentByName}</span></>}
                                       </div>
                                     </div>
                                     <div className="flex items-center gap-1 flex-shrink-0">
                                       <Badge variant={st.variant as any} className="text-[10px] h-5 px-1.5">{st.label}</Badge>
                                       {o.status === "draft" && (
                                         <Button size="sm" variant="ghost" className="h-6 text-[10px] px-1.5 text-primary hover:bg-primary/10" onClick={() => handleOfferSend(o)}>
                                           <Mail className="h-2.5 w-2.5 mr-0.5" /> Wyślij
                                         </Button>
                                       )}
                                       {(o.status === "sent" || o.status === "draft") && (
                                         <Button size="sm" variant="ghost" className="h-6 text-[10px] px-1.5 text-green-700 hover:text-green-800 hover:bg-green-50" onClick={() => handleOfferAccept(o)}>
                                           <Trophy className="h-2.5 w-2.5 mr-0.5" /> Zaakceptuj
                                         </Button>
                                       )}
                                       {o.status === "sent" && (
                                         <Button size="sm" variant="ghost" className="h-6 text-[10px] px-1.5 text-destructive hover:bg-destructive/10" onClick={() => handleOfferReject(o)}>
                                           <XCircle className="h-2.5 w-2.5 mr-0.5" /> Odrzuć
                                         </Button>
                                       )}
                                       <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-destructive hover:text-destructive" onClick={() => handleDeleteOffer(o.id)}>
                                         <Trash2 className="h-3 w-3" />
                                       </Button>
                                     </div>
                                   </div>
                                 );
                               })}
                               {offers.filter(o => o.status === "accepted").length > 0 && (
                                 <div className="px-3 py-2 bg-green-50 border border-green-200 rounded-lg text-xs flex justify-between items-center">
                                   <span className="text-muted-foreground">Łącznie zaakceptowane:</span>
                                   <span className="font-bold text-green-700">{offers.filter(o => o.status === "accepted").reduce((s, o) => s + (Number(o.total_net) || 0), 0).toLocaleString("pl-PL")} PLN netto</span>
                                 </div>
                               )}
                             </div>
                          )}
                        </div>
                      );

                      if (activeKey === "invoices") return (
                        <div>
                          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Faktury</div>
                          <DealInvoicesTab dealId={dealId!} clientId={deal?.client_id} />
                        </div>
                      );

                      if (activeKey === "audits") return (
                        <div className="space-y-3">
                          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Audyty</div>
                          <DealAuditTemplatesTab dealId={dealId!} scopeTypeIds={selectedScopeTypes} />
                          {catFiles.length > 0 && (
                            <div>
                              <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">Pliki audytu</div>
                              <div className="space-y-0.5">
                                {catFiles.map(f => (
                                  <div key={f.id} className="flex items-center gap-2 py-1.5 px-2 group rounded-md hover:bg-muted/40 transition-colors">
                                    <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                                    <span className="text-xs flex-1 truncate">{f.label || f.name}</span>
                                    <span className="text-[10px] text-muted-foreground">{new Date(f.created_at).toLocaleDateString("pl-PL")}</span>
                                    <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                      {isPreviewable(f.mime_type) && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handlePreviewFile(f)}><Eye className="h-3 w-3" /></Button>}
                                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleDownloadFile(f)}><Download className="h-3 w-3" /></Button>
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button variant="ghost" size="icon" className="h-6 w-6" title="Przenieś do..."><MoveRight className="h-3 w-3" /></Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                          <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Przenieś do:</div>
                                          <DropdownMenuSeparator />
                                          {ATTACHMENT_CATEGORIES.filter(c => c.value !== f.category).map(c => (
                                            <DropdownMenuItem key={c.value} onClick={() => handleMoveFileCategory(f, c.value)}>{c.icon} {c.label}</DropdownMenuItem>
                                          ))}
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                      <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleDeleteFile(f)}><Trash2 className="h-3 w-3" /></Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );

                      // Zwykłe pliki (Projekty, Zdjęcia, Umowy, Inne)
                      const catDef = ATTACHMENT_CATEGORIES.find(c => c.value === activeKey);
                      return (
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{catDef?.label}</span>
                            <Button variant="outline" size="sm" className="h-6 text-[10px] gap-1 px-2" onClick={() => { setUploadCategory(activeKey); setUploadDialogOpen(true); }}>
                              <Plus className="h-3 w-3" /> Dodaj plik
                            </Button>
                          </div>
                          {catFiles.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center">
                              <span className="text-2xl mb-2">{catDef?.icon}</span>
                              <p className="text-sm text-muted-foreground">Brak plików</p>
                              <button
                                onClick={() => { setUploadCategory(activeKey); setUploadDialogOpen(true); }}
                                className="text-xs text-primary hover:underline mt-1"
                              >
                                + Dodaj pierwszy plik
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              {catFiles.map(f => (
                                <div key={f.id} className="flex items-center gap-2 py-1.5 px-2 group rounded-md hover:bg-muted/40 transition-colors">
                                  {isImageFile(f.mime_type) ? <Image className="h-3.5 w-3.5 text-primary flex-shrink-0" /> : <FileText className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />}
                                  <span className="text-xs font-medium flex-1 truncate">{f.label || f.name}</span>
                                  <span className="text-[10px] text-muted-foreground flex-shrink-0">{new Date(f.created_at).toLocaleDateString("pl-PL")}</span>
                                  <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                                    {isPreviewable(f.mime_type) && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handlePreviewFile(f)}><Eye className="h-3 w-3" /></Button>}
                                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleDownloadFile(f)}><Download className="h-3 w-3" /></Button>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-6 w-6" title="Przenieś do..."><MoveRight className="h-3 w-3" /></Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Przenieś do:</div>
                                        <DropdownMenuSeparator />
                                        {ATTACHMENT_CATEGORIES.filter(c => c.value !== f.category).map(c => (
                                          <DropdownMenuItem key={c.value} onClick={() => handleMoveFileCategory(f, c.value)}>{c.icon} {c.label}</DropdownMenuItem>
                                        ))}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => handleDeleteFile(f)}><Trash2 className="h-3 w-3" /></Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Preview dialog */}
                <Dialog open={previewOpen} onOpenChange={(o) => {
                  if (!o) {
                    if (previewUrl) { URL.revokeObjectURL(previewUrl); setPreviewUrl(null); }
                    setPreviewPdfData(null);
                  }
                  setPreviewOpen(o);
                }}>
                  <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
                    <DialogHeader><DialogTitle className="truncate">{previewName}</DialogTitle></DialogHeader>
                    <div className="flex-1 min-h-0 overflow-auto">
                      {previewUrl && isImageFile(previewMime) && <img src={previewUrl} alt={previewName} className="max-w-full h-auto mx-auto rounded-lg" />}
                      {previewPdfData && isPdfFile(previewMime) && <PdfViewer data={previewPdfData} />}
                    </div>
                  </DialogContent>
                </Dialog>
              </TabsContent>

              {/* TAB: Offers */}
              <TabsContent value="offers" className="mt-2">
                <DealOffersTab
                  dealId={dealId!}
                  dealTitle={deal?.title || ""}
                  clientId={deal?.client_id}
                  offers={offers}
                  profiles={profiles}
                  onReload={loadAll}
                  onUpdated={onUpdated}
                  onCloseDialog={() => onOpenChange(false)}
                />
              </TabsContent>

              {/* TAB: Subsidy (Dotacja) */}
              {(() => {
                const pts = Array.isArray(deal?.payment_type) ? deal.payment_type : [];
                const hasDotacja = pts.some((p: any) => p.type === "dotacja");
                return hasDotacja ? (
                  <TabsContent value="subsidy" className="mt-2">
                    <DealSubsidyTab dealId={dealId!} deal={deal} onUpdated={() => { loadAll(); onUpdated(); }} />
                  </TabsContent>
                ) : null;
              })()}
              {/* TAB: History */}
              <TabsContent value="history" className="mt-2">
                <TimelineView dealId={dealId} mode="deal" />
              </TabsContent>
              </div>
            </Tabs>
          </div>

          {/* RIGHT COLUMN - Comments only */}
          <div className="flex-[2] min-w-0 border-l pl-4 flex flex-col min-h-0">
            <h4 className="text-sm font-semibold flex items-center gap-1.5 mb-3">
              <MessageSquare className="h-4 w-4" /> Komentarze
            </h4>

            {/* Comment input */}
            <div className="flex gap-2 mb-2">
              <Textarea
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                placeholder="Napisz komentarz..."
                rows={2}
                className="min-h-[60px]"
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleAddComment(); } }}
              />
            </div>
            <Button size="sm" onClick={handleAddComment} disabled={!newComment.trim()} className="w-full mb-3 gap-1">
              <Plus className="h-3.5 w-3.5" /> Dodaj komentarz
            </Button>

            {/* Comments list */}
            <div className="space-y-2 flex-1 min-h-0 overflow-y-auto">
              {comments.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">Brak komentarzy</p>
              ) : (
                [...comments]
                  .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                  .map(c => {
                    const authorName = c.created_by ? (profiles[c.created_by] || "Użytkownik") : "System";
                    const color = c.created_by ? getUserColor(c.created_by) : "hsl(0, 0%, 50%)";
                    return (
                      <Card key={c.id} className="border-border/50">
                        <CardContent className="p-2.5">
                          <div className="flex items-center gap-2 mb-1">
                            <div
                              className="h-5 w-5 rounded-full flex items-center justify-center text-[9px] font-bold text-primary-foreground shrink-0"
                              style={{ backgroundColor: color }}
                            >
                              {authorName[0]?.toUpperCase() ?? "?"}
                            </div>
                            <span className="text-xs font-semibold" style={{ color }}>{authorName}</span>
                            <span className="text-[10px] text-muted-foreground ml-auto">
                              {new Date(c.created_at).toLocaleString("pl-PL")}
                            </span>
                          </div>
                          <p className="text-sm pl-7">{c.content}</p>
                        </CardContent>
                      </Card>
                    );
                  })
              )}
            </div>
          </div>
        </div>
      </DialogContent>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Dodaj załącznik</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Plik</Label>
              <input type="file" ref={fileRef} className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer" />
            </div>
            <div className="space-y-1">
              <Label>Nazwa załącznika</Label>
              <Input value={uploadLabel} onChange={e => setUploadLabel(e.target.value)} placeholder="Opcjonalnie — inna nazwa niż plik" />
            </div>
            <div className="space-y-1">
              <Label>Kategoria</Label>
              <Select value={uploadCategory} onValueChange={setUploadCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ATTACHMENT_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.icon} {c.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleUploadFile} disabled={uploading} className="w-full">
              {uploading ? "Wgrywanie..." : "Wgraj plik"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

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
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="outline" onClick={() => setLostDialogOpen(false)}>Anuluj</Button>
            <Button variant="destructive" onClick={confirmLostMove}>Oznacz jako przegraną</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stage Block Dialog - no accepted offers */}
      <AlertDialog open={stageBlockDialog.open} onOpenChange={(open) => { if (!open) setStageBlockDialog({ open: false, targetStageId: "", hasOffers: false }); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Brak zaakceptowanych ofert</AlertDialogTitle>
            <AlertDialogDescription>
              {stageBlockDialog.hasOffers
                ? 'Żadna z ofert nie ma statusu "Zaakceptowana". Wejdź w zakładkę Oferty i zaakceptuj właściwą ofertę przed przeniesieniem do tego etapu.'
                : "Ta transakcja nie ma jeszcze żadnych ofert. Dodaj i zaakceptuj ofertę w zakładce Oferty."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            {isAdmin && (
              <AlertDialogAction onClick={confirmForceStageMove}>
                Przenieś mimo to (Admin)
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Checklist block dialog */}
      <AlertDialog open={checklistBlockDialog.open} onOpenChange={(o) => { if (!o) setChecklistBlockDialog({ open: false, targetStageId: "", message: "" }); }}>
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

      {/* Deferred Dialog */}
      <Dialog open={deferDialogOpen} onOpenChange={setDeferDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-amber-600" /> Na później</DialogTitle>
          </DialogHeader>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground">Powód</label>
            <Select value={selectedDeferReason} onValueChange={setSelectedDeferReason}>
              <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Wybierz powód..." /></SelectTrigger>
              <SelectContent>
                {deferredReasons.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground">Kiedy wrócić?</label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { value: "14d", label: "+14 dni" },
                { value: "30d", label: "+30 dni" },
                { value: "90d", label: "+90 dni" },
                { value: "custom", label: "Ręcznie" },
              ].map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setDeferReminder(opt.value)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${deferReminder === opt.value ? "bg-amber-500/20 border-amber-500/50 text-amber-700" : "border-border hover:bg-muted"}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {deferReminder === "custom" && (
              <Input type="date" value={deferCustomDate} onChange={e => setDeferCustomDate(e.target.value)} className="mt-1.5" />
            )}
          </div>

          <div className="space-y-1 mt-1">
            <label className="text-xs font-semibold text-muted-foreground">Notatki</label>
            <Textarea value={deferNote} onChange={e => setDeferNote(e.target.value)} rows={2} placeholder="Dodatkowe informacje..." />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer text-sm mt-1 p-2 rounded-md border border-destructive/30 bg-destructive/5">
            <Checkbox checked={deferDoNotContact} onCheckedChange={(v) => setDeferDoNotContact(!!v)} />
            <div>
              <div className="font-medium text-destructive text-xs">Nie kontaktować</div>
              <div className="text-[10px] text-muted-foreground">Po upływie terminu automatycznie przenieś do "Przegrane"</div>
            </div>
          </label>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeferDialogOpen(false)}>Anuluj</Button>
            <Button onClick={confirmDefer} className="bg-amber-500 hover:bg-amber-600 text-white">Odłóż na później</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resume from Deferred Modal */}
      {dealId && (
        <ResumeFromDeferredModal
          open={resumeModalOpen}
          onOpenChange={setResumeModalOpen}
          dealId={dealId}
          dealTitle={deal?.title ?? ""}
          clientId={deal?.client_id}
          currentStageId={stageId}
          stages={stages.map(s => ({ ...s, sort_order: s.sort_order ?? 0 }))}
          onDone={() => { loadAll(); onUpdated(); }}
          onNavigateToOffers={() => {
            setForcedTab("offers");
          }}
        />
      )}

      {/* Client Reaction Modal */}
      <ClientReactionModal
        open={reactionModalOpen}
        onOpenChange={setReactionModalOpen}
        onConfirm={(result) => {
          if (dealId) {
            applyClientReaction({
              dealId,
              clientId: deal?.client_id,
              ...result,
            });
          }
        }}
      />

      {/* Stage Change Confirm Modal */}
      <StageChangeConfirmModal
        open={stageConfirmModal.open}
        onOpenChange={(o) => { if (!o) setStageConfirmModal({ open: false, targetStageId: "", fromName: "", toName: "", hasAutomations: false }); }}
        fromStageName={stageConfirmModal.fromName}
        toStageName={stageConfirmModal.toName}
        hasAutomations={stageConfirmModal.hasAutomations}
        onConfirm={handleStageConfirm}
      />

      {/* Contract Signed Modal */}
      {dealId && (
        <ContractSignedModal
          open={contractModalOpen}
          onOpenChange={setContractModalOpen}
          dealId={dealId}
          onConfirmed={async (installData: InstallPlanData) => {
            setContractModalOpen(false);
            const pts = Array.isArray(deal?.payment_type) ? deal.payment_type : [];
            const isDotacja = pts.some((p: any) => p.type === "dotacja");
            await executeContractSigning({
              dealId,
              clientId: deal?.client_id,
              userId: user?.id,
              dealTitle: deal?.title,
              paymentType: deal?.payment_type,
              installPlan: installData,
            });
            onUpdated();
            onOpenChange(false);
            if (isDotacja) {
              toast({
                title: "Umowa podpisana. Przeniesiono do Dotacji.",
                description: "Kliknij aby przejść do tablicy Dotacje.",
                action: (
                  <Button variant="outline" size="sm" onClick={() => navigate("/pipeline?tab=dotacje")}>
                    Przejdź do Dotacji
                  </Button>
                ),
              });
            } else {
              toast({
                title: "Umowa podpisana. Przeniesiono do Realizacji.",
                description: "Kliknij aby przejść do Realizacji.",
                action: (
                  <Button variant="outline" size="sm" onClick={() => navigate("/pipeline?tab=realizacja")}>
                    Przejdź do Realizacji
                  </Button>
                ),
              });
            }
          }}
        />
      )}

      {/* Edit Install Plan Modal */}
      {dealId && (
        <EditInstallPlanModal
          open={editInstallPlanOpen}
          onOpenChange={setEditInstallPlanOpen}
          dealId={dealId}
          currentWindow={deal?.planned_install_window ?? null}
          currentFrom={deal?.planned_install_from ?? null}
          currentTo={deal?.planned_install_to ?? null}
          currentPriority={deal?.realization_priority ?? null}
          currentNote={deal?.planned_install_note ?? null}
          onSaved={loadAll}
        />
      )}

      {/* On Hold Modal */}
      <OnHoldModal
        open={onHoldModalOpen}
        onOpenChange={setOnHoldModalOpen}
        onConfirm={async (data) => {
          setOnHoldModalOpen(false);
          await supabase.from("deals").update({
            realization_status: "on_hold",
            on_hold_reason: data.reason,
            on_hold_until: data.until,
            on_hold_note: data.note || null,
            status_changed_at: new Date().toISOString(),
            status_changed_by: user?.id,
          } as any).eq("id", dealId);
          const parts = [`powód: ${data.reason}`];
          if (data.until) parts.push(`przypomnij: ${new Date(data.until).toLocaleDateString("pl-PL")}`);
          await logDealEvent({ dealId: dealId!, clientId: deal?.client_id, eventType: "deal_created" as any, description: `Realizacja: Montaż na później (${parts.join(", ")})`, userId: user?.id });
          await logTimelineEvent({ eventType: "stage_automation", title: "Montaż na później", description: parts.join(", "), clientId: deal?.client_id, dealId: dealId!, entityType: "deal", entityId: dealId!, userId: user?.id });
          loadAll(); onUpdated();
          toast({ title: "Montaż odłożony na później" });
        }}
      />

      {/* Ready to Invoice Modal */}
      <ReadyToInvoiceModal
        open={readyToInvoiceModalOpen}
        onOpenChange={setReadyToInvoiceModalOpen}
        onConfirm={async (note) => {
          setReadyToInvoiceModalOpen(false);
          await supabase.from("deals").update({
            realization_status: "ready_to_invoice",
            ready_to_invoice_note: note || null,
            status_changed_at: new Date().toISOString(),
            status_changed_by: user?.id,
          } as any).eq("id", dealId);
          await logDealEvent({ dealId: dealId!, clientId: deal?.client_id, eventType: "deal_created" as any, description: "Realizacja: Do rozliczenia", userId: user?.id });
          await logTimelineEvent({ eventType: "stage_automation", title: "Do rozliczenia", description: note || "Oznaczono do rozliczenia", clientId: deal?.client_id, dealId: dealId!, entityType: "deal", entityId: dealId!, userId: user?.id });
          loadAll(); onUpdated();
          toast({ title: "Oznaczono do rozliczenia" });
        }}
      />
      {dealId && (
        <ProcurementModal
          open={procurementModalOpen}
          onClose={() => setProcurementModalOpen(false)}
          dealId={dealId}
          onUpdated={() => { loadAll(); onUpdated(); }}
        />
      )}
      {dealId && installConfirmModal && (
        <InstallWindowConfirmModal
          open={!!installConfirmModal}
          onClose={() => setInstallConfirmModal(null)}
          initialFrom={installConfirmModal.from}
          initialTo={installConfirmModal.to}
          onConfirm={async (from, to) => {
            await supabase.from("deals").update({
              planned_install_from: from,
              planned_install_to: to,
              planned_install_window: "DATE_RANGE",
              install_window_confirmed: true,
            } as any).eq("id", dealId);
            const desc = `Potwierdzono okno montażu: ${from} – ${to}`;
            await logDealEvent({ dealId: dealId!, clientId: deal?.client_id, eventType: "realization_status" as any, description: desc, userId: user?.id });
            await logTimelineEvent({ eventType: "stage_automation", title: "Potwierdzono termin montażu", description: desc, clientId: deal?.client_id, dealId: dealId!, entityType: "deal", entityId: dealId!, userId: user?.id });
            const nextId = installConfirmModal.nextStageId;
            setInstallConfirmModal(null);
            await handleMoveStage(nextId, "process");
          }}
        />
      )}
      {dealId && settlementMode && (
        <SettlementChecklistModal
          open={!!settlementMode}
          onClose={() => setSettlementMode(null)}
          mode={settlementMode}
          onConfirm={async () => {
            if (settlementMode === "rozlicz") {
              const doRozliczeniaStage = stages.find(s => s.name === "Do rozliczenia");
              if (doRozliczeniaStage) {
                await handleMoveStage(doRozliczeniaStage.id, "process");
              }
            } else {
              const winStage = stages.find(s => s.is_win);
              if (winStage) {
                await handleMoveStage(winStage.id, "process");
              }
            }
            setSettlementMode(null);
          }}
        />
      )}
      {/* Set Install Window Modal */}
      {dealId && (
        <SetInstallWindowModal
          open={setInstallWindowOpen}
          onOpenChange={setSetInstallWindowOpen}
           dealId={dealId}
          clientId={deal?.client_id}
          currentFrom={deal?.planned_install_from ?? null}
          currentTo={deal?.planned_install_to ?? null}
          currentNote={deal?.planned_install_note ?? null}
          currentConfirmed={!!deal?.install_window_confirmed}
          onSaved={() => { loadAll(); onUpdated(); }}
        />
      )}
    </Dialog>
  );
}
