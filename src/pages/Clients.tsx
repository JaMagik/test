import { useEffect, useState, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Plus, Search, Building2, User, AlertTriangle, Trash2, Merge, FileSpreadsheet, MoreVertical, ArrowUpDown, ArrowUp, ArrowDown, CheckSquare, X, Users, Settings, GripVertical, Save, FolderOpen, Pencil, Home } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import QuickFilters, { type FilterFieldDef, type FilterCondition, applyFilters } from "@/components/deals/QuickFilters";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import * as XLSX from "xlsx";

interface Client {
  id: string;
  name: string;
  client_type: string;
  address: string | null;
  city: string | null;
  postal_code: string | null;
  nip: string | null;
  tags: string[];
  created_at: string;
}

interface ClientContactInfo {
  phones: string[];
  emails: string[];
}

interface DuplicateGroup {
  type: "phone" | "email";
  value: string;
  clients: { id: string; name: string }[];
}

type PhoneRow = { label: string; phone: string };
type EmailRow = { label: string; email: string };

type SortField = "name" | "client_type" | "address" | "value" | "created_at" | "service_date" | string;
type SortDir = "asc" | "desc";

// Column definition
interface ColumnDef {
  key: string;
  label: string;
  category: "person" | "custom";
  defaultVisible: boolean;
}

const BASE_COLUMNS: ColumnDef[] = [
  { key: "name", label: "Imię i nazwisko / Nazwa", category: "person", defaultVisible: true },
  { key: "client_type", label: "Typ", category: "person", defaultVisible: false },
  { key: "phone", label: "Telefon", category: "person", defaultVisible: true },
  { key: "email", label: "E-mail", category: "person", defaultVisible: true },
  { key: "address", label: "Adres", category: "person", defaultVisible: true },
  { key: "nip", label: "NIP", category: "person", defaultVisible: false },
  { key: "tags", label: "Etykiety", category: "person", defaultVisible: false },
  { key: "value", label: "Wartość PLN", category: "person", defaultVisible: true },
  { key: "created_at", label: "Data dodania", category: "person", defaultVisible: true },
  { key: "service_date", label: "Data wykonania usługi", category: "person", defaultVisible: true },
  { key: "open_deals", label: "Otwarte szanse sprzedaży", category: "person", defaultVisible: false },
  { key: "won_deals", label: "Wygrane szanse sprzedaży", category: "person", defaultVisible: false },
  { key: "lost_deals", label: "Utracone szanse sprzedaży", category: "person", defaultVisible: false },
  { key: "next_activity_date", label: "Data następnego działania", category: "person", defaultVisible: false },
  { key: "activities_count", label: "Ogółem działań", category: "person", defaultVisible: false },
];

const STORAGE_KEY = "clients_visible_columns";
const COLUMN_ORDER_KEY = "clients_column_order";
const COLUMN_WIDTHS_KEY = "clients_column_widths";
const PRESETS_KEY = "clients_column_presets";
const ACTIVE_PRESET_KEY = "clients_active_preset";

interface ColumnPreset {
  id: string;
  name: string;
  visibleColumns: string[];
  columnOrder: string[];
  columnWidths: Record<string, number>;
}

const getDefaultVisibleKeys = (cols: ColumnDef[]) => cols.filter(c => c.defaultVisible).map(c => c.key);

const loadPresets = (): ColumnPreset[] => {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
};

const savePresets = (presets: ColumnPreset[]) => {
  localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
};

const phoneLabelOptions = [
  { value: "Komórkowy", label: "Komórkowy" },
  { value: "Służbowy", label: "Służbowy" },
  { value: "Domowy", label: "Domowy" },
  { value: "Inny", label: "Inny" },
];

const emailLabelOptions = [
  { value: "Prywatny", label: "Prywatny" },
  { value: "Służbowy", label: "Służbowy" },
  { value: "Inny", label: "Inny" },
];

export default function Clients() {
  const { user } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [clientValues, setClientValues] = useState<Record<string, { net: number; gross: number }>>({});
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([]);
  const [serviceDates, setServiceDates] = useState<Record<string, string>>({});
  const [contactInfo, setContactInfo] = useState<Record<string, ClientContactInfo>>({});

  // Extra stats for columns
  const [clientDealCounts, setClientDealCounts] = useState<Record<string, { open: number; won: number; lost: number }>>({});
  const [clientActivityStats, setClientActivityStats] = useState<Record<string, { count: number; nextDate: string | null }>>({});

  // Selection mode
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  // Sorting
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Client type filter
  const [clientTypeFilter, setClientTypeFilter] = useState<"all" | "individual" | "company">("individual");

  // Merge state
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false);
  const [mergeGroup, setMergeGroup] = useState<DuplicateGroup | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState<string>("");
  const [merging, setMerging] = useState(false);

  // Column customization
  const [columnsDialogOpen, setColumnsDialogOpen] = useState(false);
  const [customFieldDefs, setCustomFieldDefs] = useState<{ id: string; name: string; field_type: string }[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<string[]>([]);
  const [tempVisibleColumns, setTempVisibleColumns] = useState<string[]>([]);
  const [columnSearch, setColumnSearch] = useState("");
  const [columnOrder, setColumnOrder] = useState<string[]>([]);
  const [tempColumnOrder, setTempColumnOrder] = useState<string[]>([]);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [draggedColKey, setDraggedColKey] = useState<string | null>(null);

  // Inline custom field management
  const [addingCustomField, setAddingCustomField] = useState(false);
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState("text");
  const [savingField, setSavingField] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editingFieldName, setEditingFieldName] = useState("");
  const [deletingFieldId, setDeletingFieldId] = useState<string | null>(null);

  // Presets
  const [presets, setPresets] = useState<ColumnPreset[]>(loadPresets);
  const [activePresetId, setActivePresetId] = useState<string | null>(() => {
    try { return localStorage.getItem(ACTIVE_PRESET_KEY) || null; } catch { return null; }
  });
  const [presetNameDialogOpen, setPresetNameDialogOpen] = useState(false);
  const [presetNameValue, setPresetNameValue] = useState("");
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [presetDeleteConfirm, setPresetDeleteConfirm] = useState<string | null>(null);

  // Custom field values per client
  const [clientCustomFieldValues, setClientCustomFieldValues] = useState<Record<string, Record<string, string>>>({});

  // Task counts per client
  const [clientTaskCounts, setClientTaskCounts] = useState<Record<string, { total: number; open: number; overdue: number }>>({});

  // QuickFilters state
  const [filterConditions, setFilterConditions] = useState<FilterCondition[]>([]);

  // Resize handling
  const resizeRef = useRef<{ col: string; startX: number; startWidth: number } | null>(null);
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!resizeRef.current) return;
      const diff = e.clientX - resizeRef.current.startX;
      const newWidth = Math.max(60, resizeRef.current.startWidth + diff);
      setColumnWidths(prev => {
        const next = { ...prev, [resizeRef.current!.col]: newWidth };
        localStorage.setItem(COLUMN_WIDTHS_KEY, JSON.stringify(next));
        return next;
      });
    };
    const handleMouseUp = () => {
      resizeRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);
  const startResize = (colKey: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const th = (e.target as HTMLElement).closest('th');
    const startWidth = th?.getBoundingClientRect().width ?? 120;
    resizeRef.current = { col: colKey, startX: e.clientX, startWidth };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  // New client form state
  const [clientType, setClientType] = useState("individual");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [nip, setNip] = useState("");
  const [nipLoading, setNipLoading] = useState(false);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [notes, setNotes] = useState("");
  const [phones, setPhones] = useState<PhoneRow[]>([{ label: "Komórkowy", phone: "" }]);
  const [emails, setEmails] = useState<EmailRow[]>([{ label: "Prywatny", email: "" }]);
  const [repFirstName, setRepFirstName] = useState("");
  const [repLastName, setRepLastName] = useState("");
  const [saving, setSaving] = useState(false);

  // Property type selection
  const [propertyType, setPropertyType] = useState<"" | "nowy_dom" | "modernizacja">("");
  // New house fields (no street, just plot number)
  const [housePlotNumber, setHousePlotNumber] = useState("");
  const [houseDistrict, setHouseDistrict] = useState("");
  const [houseCity, setHouseCity] = useState("");
  const [housePostalCode, setHousePostalCode] = useState("");
  // Modernization fields (existing home)
  const [houseAddress, setHouseAddress] = useState("");
  const [modernizacjaDifferentAddress, setModernizacjaDifferentAddress] = useState(false);

  // All columns including custom fields
  const allColumns = useMemo<ColumnDef[]>(() => {
    const custom: ColumnDef[] = customFieldDefs.map(f => ({
      key: `custom_${f.id}`,
      label: f.name,
      category: "custom" as const,
      defaultVisible: false,
    }));
    return [...BASE_COLUMNS, ...custom];
  }, [customFieldDefs]);

  // Initialize visible columns from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try { setVisibleColumns(JSON.parse(stored)); } catch { setVisibleColumns(getDefaultVisibleKeys(allColumns)); }
    } else {
      setVisibleColumns(getDefaultVisibleKeys(allColumns));
    }
    try { const o = localStorage.getItem(COLUMN_ORDER_KEY); if (o) setColumnOrder(JSON.parse(o)); } catch {}
    try { const w = localStorage.getItem(COLUMN_WIDTHS_KEY); if (w) setColumnWidths(JSON.parse(w)); } catch {}
  }, [allColumns]);

  // Load custom field definitions
  useEffect(() => {
    const loadCustomFields = async () => {
      const { data } = await supabase
        .from("deal_custom_field_definitions")
        .select("id, name, field_type")
        .eq("is_active", true)
        .order("sort_order");
      setCustomFieldDefs(data ?? []);
    };
    loadCustomFields();
  }, []);

  const resetForm = () => {
    setClientType("individual");
    setFirstName(""); setLastName("");
    setCompanyName(""); setNip("");
    setAddress(""); setCity(""); setPostalCode("");
    setNotes("");
    setPhones([{ label: "Komórkowy", phone: "" }]);
    setEmails([{ label: "Prywatny", email: "" }]);
    setRepFirstName(""); setRepLastName("");
    setPropertyType("");
    setHousePlotNumber(""); setHouseDistrict(""); setHouseAddress(""); setHouseCity(""); setHousePostalCode("");
    setModernizacjaDifferentAddress(false);
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  const loadClients = async () => {
    let query = supabase.from("clients").select("id, name, client_type, address, city, postal_code, nip, tags, created_at").order("created_at", { ascending: false });
    if (search) {
      query = query.or(`name.ilike.%${search}%,city.ilike.%${search}%,nip.ilike.%${search}%,address.ilike.%${search}%,postal_code.ilike.%${search}%`);
    }
    const { data } = await query;
    setClients((data as any) ?? []);

    if (data && data.length > 0) {
      const clientIds = data.map((c: any) => c.id);
      const [dealsRes, stagesRes, projectsRes, contactsRes, activitiesRes] = await Promise.all([
        supabase.from("deals").select("id, client_id, value, pipeline_stage_id, deal_items(quantity, unit_price)").in("client_id", clientIds),
        supabase.from("pipeline_stages").select("id, is_loss, is_win"),
        supabase.from("projects").select("client_id, end_date, stage").in("client_id", clientIds),
        supabase.from("contacts").select("id, client_id").in("client_id", clientIds),
        supabase.from("activities").select("id, client_id, due_date, is_done").in("client_id", clientIds),
      ]);

      // Load tasks via deal IDs
      const dealIdsForTasks = (dealsRes.data ?? []).map((d: any) => d.id);
      let tasksData: any[] = [];
      if (dealIdsForTasks.length > 0) {
        const { data: td } = await supabase.from("tasks").select("id, deal_id, is_completed, due_date").in("deal_id", dealIdsForTasks);
        tasksData = td ?? [];
      }

      // Task stats per client (via deals)
      const dealClientMapForTasks: Record<string, string> = {};
      (dealsRes.data ?? []).forEach((d: any) => { dealClientMapForTasks[d.id] = d.client_id; });
      const taskStats: Record<string, { total: number; open: number; overdue: number }> = {};
      const today = new Date().toISOString().slice(0, 10);
      tasksData.forEach((t: any) => {
        const clientId = dealClientMapForTasks[t.deal_id];
        if (!clientId) return;
        if (!taskStats[clientId]) taskStats[clientId] = { total: 0, open: 0, overdue: 0 };
        taskStats[clientId].total++;
        if (!t.is_completed) {
          taskStats[clientId].open++;
          if (t.due_date && t.due_date < today) taskStats[clientId].overdue++;
        }
      });
      setClientTaskCounts(taskStats);

      // Activity stats
      const actStats: Record<string, { count: number; nextDate: string | null }> = {};
      (activitiesRes.data ?? []).forEach((a: any) => {
        if (!actStats[a.client_id]) actStats[a.client_id] = { count: 0, nextDate: null };
        actStats[a.client_id].count++;
        if (a.due_date && !a.is_done) {
          if (a.due_date >= today) {
            if (!actStats[a.client_id].nextDate || a.due_date < actStats[a.client_id].nextDate!) {
              actStats[a.client_id].nextDate = a.due_date;
            }
          }
        }
      });
      setClientActivityStats(actStats);

      // Deal counts by stage
      const winStageIds = new Set((stagesRes.data ?? []).filter((s: any) => s.is_win).map((s: any) => s.id));
      const lossStageIds = new Set((stagesRes.data ?? []).filter((s: any) => s.is_loss).map((s: any) => s.id));
      const dealCounts: Record<string, { open: number; won: number; lost: number }> = {};
      (dealsRes.data as any[] ?? []).forEach((d: any) => {
        if (!dealCounts[d.client_id]) dealCounts[d.client_id] = { open: 0, won: 0, lost: 0 };
        if (winStageIds.has(d.pipeline_stage_id)) {
          dealCounts[d.client_id].won++;
        } else if (lossStageIds.has(d.pipeline_stage_id)) {
          dealCounts[d.client_id].lost++;
        } else {
          dealCounts[d.client_id].open++;
        }
      });
      setClientDealCounts(dealCounts);

      // Load contact phones & emails
      const allContacts = contactsRes.data ?? [];
      const contactIds = allContacts.map((c: any) => c.id);
      const contactClientMap: Record<string, string> = {};
      allContacts.forEach((c: any) => { contactClientMap[c.id] = c.client_id; });

      if (contactIds.length > 0) {
        const [phonesRes, emailsRes] = await Promise.all([
          supabase.from("contact_phones").select("contact_id, phone").in("contact_id", contactIds),
          supabase.from("contact_emails").select("contact_id, email").in("contact_id", contactIds),
        ]);
        const ci: Record<string, ClientContactInfo> = {};
        (phonesRes.data ?? []).forEach((p: any) => {
          const cid = contactClientMap[p.contact_id];
          if (!cid) return;
          if (!ci[cid]) ci[cid] = { phones: [], emails: [] };
          if (!ci[cid].phones.includes(p.phone)) ci[cid].phones.push(p.phone);
        });
        (emailsRes.data ?? []).forEach((e: any) => {
          const cid = contactClientMap[e.contact_id];
          if (!cid) return;
          if (!ci[cid]) ci[cid] = { phones: [], emails: [] };
          if (!ci[cid].emails.includes(e.email)) ci[cid].emails.push(e.email);
        });
        setContactInfo(ci);
      }

      const vals: Record<string, { net: number; gross: number }> = {};
      (dealsRes.data as any[] ?? []).forEach((d: any) => {
        if (lossStageIds.has(d.pipeline_stage_id)) return;
        const items = d.deal_items ?? [];
        let net = 0;
        if (items.length > 0) {
          net = items.reduce((s: number, i: any) => s + (i.quantity * i.unit_price), 0);
        } else {
          net = Number(d.value) || 0;
        }
        if (!vals[d.client_id]) vals[d.client_id] = { net: 0, gross: 0 };
        vals[d.client_id].net += net;
      });
      Object.keys(vals).forEach(k => { vals[k].gross = vals[k].net * 1.23; });
      setClientValues(vals);

      // Service dates from projects (latest completed end_date)
      const sdMap: Record<string, string> = {};
      (projectsRes.data ?? []).forEach((p: any) => {
        if (p.end_date && (p.stage === "completed" || p.stage === "handover")) {
          if (!sdMap[p.client_id] || p.end_date > sdMap[p.client_id]) {
            sdMap[p.client_id] = p.end_date;
          }
        }
      });
      setServiceDates(sdMap);

      // Load custom field values if any custom columns visible
      const customColKeys = visibleColumns.filter(k => k.startsWith("custom_"));
      if (customColKeys.length > 0) {
        // Get deals for these clients, then get custom field values for those deals
        const dealIds = (dealsRes.data ?? []).map((d: any) => d.id);
        if (dealIds.length > 0) {
          const { data: cfv } = await supabase
            .from("deal_custom_field_values")
            .select("deal_id, field_id, value")
            .in("deal_id", dealIds);

          // Map deal_id -> client_id
          const dealClientMap: Record<string, string> = {};
          (dealsRes.data ?? []).forEach((d: any) => { dealClientMap[d.id] = d.client_id; });

          const cfMap: Record<string, Record<string, string>> = {};
          (cfv ?? []).forEach((v: any) => {
            const clientId = dealClientMap[v.deal_id];
            if (!clientId) return;
            if (!cfMap[clientId]) cfMap[clientId] = {};
            // Keep first non-empty value per field
            if (!cfMap[clientId][v.field_id] && v.value) {
              cfMap[clientId][v.field_id] = v.value;
            }
          });
          setClientCustomFieldValues(cfMap);
        }
      }
    }
  };

  const loadDuplicates = async () => {
    const [phonesRes, emailsRes, contactsRes] = await Promise.all([
      supabase.from("contact_phones").select("phone, contact_id"),
      supabase.from("contact_emails").select("email, contact_id"),
      supabase.from("contacts").select("id, client_id, phone, email"),
    ]);

    const contactsData = contactsRes.data ?? [];
    const contactClientMap: Record<string, string> = {};
    contactsData.forEach((c: any) => { contactClientMap[c.id] = c.client_id; });

    const phoneMap: Record<string, Set<string>> = {};
    (phonesRes.data ?? []).forEach((p: any) => {
      const clean = p.phone.replace(/\s/g, "");
      if (!clean) return;
      if (!phoneMap[clean]) phoneMap[clean] = new Set();
      const clientId = contactClientMap[p.contact_id];
      if (clientId) phoneMap[clean].add(clientId);
    });
    contactsData.forEach((c: any) => {
      if (!c.phone) return;
      const clean = c.phone.replace(/\s/g, "");
      if (!phoneMap[clean]) phoneMap[clean] = new Set();
      phoneMap[clean].add(c.client_id);
    });

    const emailMap: Record<string, Set<string>> = {};
    (emailsRes.data ?? []).forEach((e: any) => {
      const clean = e.email.toLowerCase().trim();
      if (!clean) return;
      if (!emailMap[clean]) emailMap[clean] = new Set();
      const clientId = contactClientMap[e.contact_id];
      if (clientId) emailMap[clean].add(clientId);
    });
    contactsData.forEach((c: any) => {
      if (!c.email) return;
      const clean = c.email.toLowerCase().trim();
      if (!emailMap[clean]) emailMap[clean] = new Set();
      emailMap[clean].add(c.client_id);
    });

    const dupClientIds = new Set<string>();
    const groups: DuplicateGroup[] = [];

    Object.entries(phoneMap).forEach(([phone, clientIds]) => {
      if (clientIds.size > 1) {
        clientIds.forEach(id => dupClientIds.add(id));
        groups.push({ type: "phone", value: phone, clients: Array.from(clientIds).map(id => ({ id, name: "" })) });
      }
    });
    Object.entries(emailMap).forEach(([email, clientIds]) => {
      if (clientIds.size > 1) {
        clientIds.forEach(id => dupClientIds.add(id));
        groups.push({ type: "email", value: email, clients: Array.from(clientIds).map(id => ({ id, name: "" })) });
      }
    });

    if (dupClientIds.size > 0) {
      const { data: clientNames } = await supabase.from("clients").select("id, name").in("id", Array.from(dupClientIds));
      const nameMap: Record<string, string> = {};
      (clientNames ?? []).forEach((c: any) => { nameMap[c.id] = c.name; });
      groups.forEach(g => {
        g.clients = g.clients.map(c => ({ ...c, name: nameMap[c.id] ?? "?" }));
      });
    }

    setDuplicates(groups);
  };

  useEffect(() => { loadClients(); }, [search, visibleColumns]);
  useEffect(() => { loadDuplicates(); }, []);

  // === FILTER FIELD DEFINITIONS ===
  const clientFilterFields = useMemo<FilterFieldDef[]>(() => {
    const fields: FilterFieldDef[] = [
      { key: "name", label: "Nazwa klienta", type: "text" },
      { key: "client_type", label: "Typ klienta", type: "select", options: [
        { value: "individual", label: "Osoba prywatna" },
        { value: "company", label: "Firma" },
      ]},
      { key: "city", label: "Miasto", type: "text" },
      { key: "address", label: "Adres", type: "text" },
      { key: "postal_code", label: "Kod pocztowy", type: "text" },
      { key: "nip", label: "NIP", type: "text" },
      { key: "tags", label: "Etykiety", type: "text" },
      { key: "phone", label: "Telefon", type: "text" },
      { key: "email", label: "E-mail", type: "text" },
      { key: "value_net", label: "Wartość netto (PLN)", type: "number" },
      { key: "created_at", label: "Data dodania", type: "date" },
      { key: "service_date", label: "Data wykonania usługi", type: "date" },
      { key: "open_deals", label: "Otwarte szanse sprzedaży", type: "number" },
      { key: "won_deals", label: "Wygrane szanse sprzedaży", type: "number" },
      { key: "lost_deals", label: "Utracone szanse sprzedaży", type: "number" },
      { key: "activities_count", label: "Ilość działań", type: "number" },
      { key: "next_activity_date", label: "Data następnego działania", type: "date" },
      { key: "tasks_total", label: "Wszystkie zadania", type: "number" },
      { key: "tasks_open", label: "Otwarte zadania", type: "number" },
      { key: "tasks_overdue", label: "Zaległe zadania", type: "number" },
    ];
    // Add custom field definitions
    customFieldDefs.forEach(cf => {
      const fieldType: "text" | "number" | "date" | "select" = 
        cf.field_type === "number" ? "number" :
        cf.field_type === "date" ? "date" :
        cf.field_type === "select" ? "select" : "text";
      fields.push({ key: `custom_${cf.id}`, label: cf.name, type: fieldType });
    });
    return fields;
  }, [customFieldDefs]);

  const getClientFilterValue = (client: Client, fieldKey: string): any => {
    const ci = contactInfo[client.id];
    const val = clientValues[client.id];
    const sd = serviceDates[client.id];
    const dc = clientDealCounts[client.id];
    const as = clientActivityStats[client.id];
    const tc = clientTaskCounts[client.id];

    switch (fieldKey) {
      case "name": return client.name;
      case "client_type": return client.client_type;
      case "city": return client.city ?? "";
      case "address": return buildFullAddress(client);
      case "postal_code": return client.postal_code ?? "";
      case "nip": return client.nip ?? "";
      case "tags": return (client.tags ?? []).join(", ");
      case "phone": return (ci?.phones ?? []).join(", ");
      case "email": return (ci?.emails ?? []).join(", ");
      case "value_net": return val?.net ?? 0;
      case "created_at": return client.created_at;
      case "service_date": return sd ?? "";
      case "open_deals": return dc?.open ?? 0;
      case "won_deals": return dc?.won ?? 0;
      case "lost_deals": return dc?.lost ?? 0;
      case "activities_count": return as?.count ?? 0;
      case "next_activity_date": return as?.nextDate ?? "";
      case "tasks_total": return tc?.total ?? 0;
      case "tasks_open": return tc?.open ?? 0;
      case "tasks_overdue": return tc?.overdue ?? 0;
      default:
        if (fieldKey.startsWith("custom_")) {
          const fId = fieldKey.replace("custom_", "");
          return clientCustomFieldValues[client.id]?.[fId] ?? "";
        }
        return "";
    }
  };


  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => prev === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-40" />;
    return sortDir === "asc" ? <ArrowUp className="h-3 w-3 ml-1" /> : <ArrowDown className="h-3 w-3 ml-1" />;
  };

  const buildFullAddress = (c: Client) => {
    const parts = [c.address, c.postal_code, c.city].filter(Boolean);
    return parts.join(", ");
  };

  const filteredByType = clients.filter(c => {
    if (clientTypeFilter === "individual") return c.client_type !== "company";
    if (clientTypeFilter === "company") return c.client_type === "company";
    return true;
  });

  const sortedClients = [...filteredByType].sort((a, b) => {
    if (!sortField) return 0;
    const dir = sortDir === "asc" ? 1 : -1;
    switch (sortField) {
      case "name":
        return dir * a.name.localeCompare(b.name, "pl");
      case "client_type":
        return dir * a.client_type.localeCompare(b.client_type);
      case "address": {
        const addrA = buildFullAddress(a);
        const addrB = buildFullAddress(b);
        return dir * addrA.localeCompare(addrB, "pl");
      }
      case "value": {
        const va = clientValues[a.id]?.net ?? 0;
        const vb = clientValues[b.id]?.net ?? 0;
        return dir * (va - vb);
      }
      case "created_at":
        return dir * (new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
      case "service_date": {
        const da = serviceDates[a.id] ?? "";
        const db = serviceDates[b.id] ?? "";
        return dir * da.localeCompare(db);
      }
      default:
        return 0;
    }
  });

  // Apply QuickFilters
  const finalClients = useMemo(() => {
    if (filterConditions.length === 0) return sortedClients;
    return applyFilters(sortedClients, filterConditions, clientFilterFields, getClientFilterValue);
  }, [sortedClients, filterConditions, clientFilterFields, contactInfo, clientValues, serviceDates, clientDealCounts, clientActivityStats, clientTaskCounts, clientCustomFieldValues]);

  const handleNipLookup = async () => {
    const cleanNip = nip.replace(/[^0-9]/g, "");
    if (cleanNip.length !== 10) {
      toast({ title: "Błąd", description: "NIP musi mieć 10 cyfr", variant: "destructive" });
      return;
    }
    setNipLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("nip-lookup", { body: { nip: cleanNip } });
      if (error || data?.error) {
        toast({ title: "Nie znaleziono", description: data?.error || "Błąd wyszukiwania", variant: "destructive" });
      } else {
        if (data.name) setCompanyName(data.name);
        if (data.address) setAddress(data.address);
        toast({ title: "Pobrano dane z GUS" });
      }
    } catch {
      toast({ title: "Błąd połączenia z GUS", variant: "destructive" });
    }
    setNipLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyType) {
      toast({ title: "Wybierz kategorię nieruchomości", description: "Zaznacz 'Nowy dom' lub 'Modernizacja' przed zapisem", variant: "destructive" });
      return;
    }
    setSaving(true);
    const isCompany = clientType === "company";
    const fullName = isCompany ? companyName.trim() : `${firstName} ${lastName}`.trim();

    const { data: newClient, error } = await supabase.from("clients").insert({
      name: fullName,
      client_type: clientType,
      nip: nip || null,
      address: address || null,
      city: city || null,
      postal_code: postalCode || null,
      notes: notes || null,
      created_by: user?.id,
    }).select("id").maybeSingle();

    if (error || !newClient) {
      toast({ title: "Błąd", description: error?.message ?? "Nie udało się dodać klienta", variant: "destructive" });
      setSaving(false);
      return;
    }

    const contactFirstName = isCompany ? repFirstName : firstName;
    const contactLastName = isCompany ? repLastName : lastName;
    const primaryPhone = phones.find(p => p.phone.trim())?.phone?.trim() || null;
    const primaryEmail = emails.find(e => e.email.trim())?.email?.trim() || null;

    const { data: newContact } = await supabase.from("contacts").insert({
      client_id: newClient.id,
      first_name: contactFirstName || fullName,
      last_name: contactLastName,
      phone: primaryPhone,
      email: primaryEmail,
      is_primary: true,
    }).select("id").maybeSingle();

    if (newContact) {
      const phonesToInsert = phones.filter(p => p.phone.trim()).map(p => ({
        contact_id: newContact.id, label: p.label, phone: p.phone.trim(),
      }));
      const emailsToInsert = emails.filter(e => e.email.trim()).map(e => ({
        contact_id: newContact.id, label: e.label, email: e.email.trim(),
      }));
      if (phonesToInsert.length > 0) await supabase.from("contact_phones").insert(phonesToInsert);
      if (emailsToInsert.length > 0) await supabase.from("contact_emails").insert(emailsToInsert);
    }

    // Save property / construction address
    if (propertyType === "nowy_dom" && (housePlotNumber.trim() || houseCity.trim())) {
      const addr = [housePlotNumber.trim(), houseDistrict.trim()].filter(Boolean).join(", ") || "—";
      await supabase.from("properties").insert({
        client_id: newClient.id,
        address: addr,
        city: houseCity.trim() || null,
        postal_code: housePostalCode.trim() || null,
        label: "Nowy dom – adres budowy",
      } as any);
    } else if (propertyType === "modernizacja") {
      const modrAddr = modernizacjaDifferentAddress ? houseAddress.trim() : address.trim();
      const modrCity = modernizacjaDifferentAddress ? houseCity.trim() : city.trim();
      const modrPostal = modernizacjaDifferentAddress ? housePostalCode.trim() : postalCode.trim();
      if (modrAddr) {
        await supabase.from("properties").insert({
          client_id: newClient.id,
          address: modrAddr,
          city: modrCity || null,
          postal_code: modrPostal || null,
          label: "Modernizacja – istniejący budynek",
        } as any);
      }
    }

    setSaving(false);
    toast({ title: "Klient dodany" });
    setDialogOpen(false);
    resetForm();
    loadClients();
    loadDuplicates();
  };

  // === MERGE DUPLICATES ===
  const handleMerge = async () => {
    if (!mergeGroup || !mergeTargetId) return;
    setMerging(true);
    const sourceIds = mergeGroup.clients.map(c => c.id).filter(id => id !== mergeTargetId);

    try {
      for (const sourceId of sourceIds) {
        await Promise.all([
          supabase.from("deals").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
          supabase.from("contacts").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
          supabase.from("properties").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
          supabase.from("service_tickets").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
          supabase.from("activities").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
          supabase.from("comments").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
          supabase.from("files").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
          supabase.from("projects").update({ client_id: mergeTargetId }).eq("client_id", sourceId),
        ]);
        await supabase.from("clients").delete().eq("id", sourceId);
      }
      toast({ title: "Klienci scaleni", description: `Przeniesiono dane do: ${mergeGroup.clients.find(c => c.id === mergeTargetId)?.name}` });
      setMergeDialogOpen(false);
      setMergeGroup(null);
      setMergeTargetId("");
      loadClients();
      loadDuplicates();
    } catch (err: any) {
      toast({ title: "Błąd scalania", description: err?.message, variant: "destructive" });
    }
    setMerging(false);
  };

  // === EXPORT TO EXCEL ===
  const handleExportExcel = () => {
    const dataToExport = clients.filter(c => selectedIds.has(c.id));
    if (dataToExport.length === 0) {
      toast({ title: "Zaznacz klientów do eksportu", variant: "destructive" });
      return;
    }
    const rows = dataToExport.map(c => {
      const val = clientValues[c.id];
      const sd = serviceDates[c.id];
      return {
        "Nazwa": c.name,
        "Typ": c.client_type === "company" ? "Firma" : "Osoba",
        "Adres": buildFullAddress(c),
        "NIP": c.nip ?? "",
        "Wartość netto": val?.net ?? 0,
        "Wartość brutto": val?.gross ?? 0,
        "Data dodania": new Date(c.created_at).toLocaleDateString("pl-PL"),
        "Data wykonania usługi": sd ? new Date(sd).toLocaleDateString("pl-PL") : "",
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Klienci");
    XLSX.writeFile(wb, `klienci_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast({ title: `Wyeksportowano ${dataToExport.length} klientów` });
  };

  // === BULK DELETE ===
  const handleBulkDelete = async () => {
    const idsToDelete = Array.from(selectedIds);
    try {
      for (const id of idsToDelete) {
        const { data: contacts } = await supabase.from("contacts").select("id").eq("client_id", id);
        if (contacts && contacts.length > 0) {
          const contactIds = contacts.map(c => c.id);
          await Promise.all([
            supabase.from("contact_phones").delete().in("contact_id", contactIds),
            supabase.from("contact_emails").delete().in("contact_id", contactIds),
          ]);
          await supabase.from("contacts").delete().eq("client_id", id);
        }
        await supabase.from("clients").delete().eq("id", id);
      }
      toast({ title: `Usunięto ${idsToDelete.length} klientów` });
      setSelectedIds(new Set());
      setDeleteDialogOpen(false);
      setSelectionMode(false);
      loadClients();
      loadDuplicates();
    } catch (err: any) {
      toast({ title: "Błąd usuwania", description: err?.message, variant: "destructive" });
    }
  };

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === clients.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(clients.map(c => c.id)));
    }
  };

  // === COLUMN CUSTOMIZATION ===
  const openColumnsDialog = () => {
    setTempVisibleColumns([...visibleColumns]);
    setTempColumnOrder([...columnOrder]);
    setColumnSearch("");
    setAddingCustomField(false);
    setEditingFieldId(null);
    setDeletingFieldId(null);
    setColumnsDialogOpen(true);
  };

  // Custom field CRUD
  const handleAddCustomField = async () => {
    const name = newFieldName.trim();
    if (!name) return;
    setSavingField(true);
    const maxOrder = customFieldDefs.length;
    const { data, error } = await supabase.from("deal_custom_field_definitions").insert({
      name,
      field_type: newFieldType,
      is_active: true,
      sort_order: maxOrder + 1,
    }).select("id, name, field_type").maybeSingle();
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else if (data) {
      setCustomFieldDefs(prev => [...prev, data]);
      const newKey = `custom_${data.id}`;
      setTempVisibleColumns(prev => [...prev, newKey]);
      setNewFieldName("");
      setNewFieldType("text");
      setAddingCustomField(false);
      toast({ title: `Dodano pole "${name}"` });
    }
    setSavingField(false);
  };

  const handleRenameField = async (fieldId: string) => {
    const name = editingFieldName.trim();
    if (!name) return;
    const { error } = await supabase.from("deal_custom_field_definitions").update({ name }).eq("id", fieldId);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      setCustomFieldDefs(prev => prev.map(f => f.id === fieldId ? { ...f, name } : f));
      toast({ title: `Zmieniono nazwę na "${name}"` });
    }
    setEditingFieldId(null);
    setEditingFieldName("");
  };

  const handleDeleteField = async (fieldId: string) => {
    const { error } = await supabase.from("deal_custom_field_definitions").update({ is_active: false }).eq("id", fieldId);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      setCustomFieldDefs(prev => prev.filter(f => f.id !== fieldId));
      const key = `custom_${fieldId}`;
      setTempVisibleColumns(prev => prev.filter(k => k !== key));
      toast({ title: "Pole usunięte" });
    }
    setDeletingFieldId(null);
  };

  const saveColumnSettings = () => {
    setVisibleColumns(tempVisibleColumns);
    setColumnOrder(tempColumnOrder);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tempVisibleColumns));
    localStorage.setItem(COLUMN_ORDER_KEY, JSON.stringify(tempColumnOrder));
    setActivePresetId(null);
    localStorage.removeItem(ACTIVE_PRESET_KEY);
    setColumnsDialogOpen(false);
    toast({ title: "Zapisano ustawienia kolumn" });
  };

  // === PRESET FUNCTIONS ===
  const handleSaveAsPreset = () => {
    setEditingPresetId(null);
    setPresetNameValue("");
    setPresetNameDialogOpen(true);
  };

  const handleConfirmPresetName = () => {
    const name = presetNameValue.trim();
    if (!name) return;

    if (editingPresetId) {
      // Rename existing preset
      const updated = presets.map(p => p.id === editingPresetId ? { ...p, name } : p);
      setPresets(updated);
      savePresets(updated);
      toast({ title: `Zmieniono nazwę na "${name}"` });
    } else {
      // Create new preset from current temp settings
      const newPreset: ColumnPreset = {
        id: crypto.randomUUID(),
        name,
        visibleColumns: [...tempVisibleColumns],
        columnOrder: [...tempColumnOrder],
        columnWidths: { ...columnWidths },
      };
      const updated = [...presets, newPreset];
      setPresets(updated);
      savePresets(updated);
      setActivePresetId(newPreset.id);
      localStorage.setItem(ACTIVE_PRESET_KEY, newPreset.id);
      toast({ title: `Preset "${name}" zapisany` });
    }
    setPresetNameDialogOpen(false);
    setEditingPresetId(null);
    setPresetNameValue("");
  };

  const handleLoadPreset = (preset: ColumnPreset) => {
    setVisibleColumns(preset.visibleColumns);
    setColumnOrder(preset.columnOrder);
    setColumnWidths(preset.columnWidths);
    setTempVisibleColumns(preset.visibleColumns);
    setTempColumnOrder(preset.columnOrder);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preset.visibleColumns));
    localStorage.setItem(COLUMN_ORDER_KEY, JSON.stringify(preset.columnOrder));
    localStorage.setItem(COLUMN_WIDTHS_KEY, JSON.stringify(preset.columnWidths));
    setActivePresetId(preset.id);
    localStorage.setItem(ACTIVE_PRESET_KEY, preset.id);
    toast({ title: `Załadowano "${preset.name}"` });
  };

  const handleUpdatePreset = (presetId: string) => {
    const updated = presets.map(p =>
      p.id === presetId
        ? { ...p, visibleColumns: [...tempVisibleColumns], columnOrder: [...tempColumnOrder], columnWidths: { ...columnWidths } }
        : p
    );
    setPresets(updated);
    savePresets(updated);
    toast({ title: "Zaktualizowano preset" });
  };

  const handleRenamePreset = (preset: ColumnPreset) => {
    setEditingPresetId(preset.id);
    setPresetNameValue(preset.name);
    setPresetNameDialogOpen(true);
  };

  const handleDeletePreset = (presetId: string) => {
    const updated = presets.filter(p => p.id !== presetId);
    setPresets(updated);
    savePresets(updated);
    if (activePresetId === presetId) {
      setActivePresetId(null);
      localStorage.removeItem(ACTIVE_PRESET_KEY);
    }
    setPresetDeleteConfirm(null);
    toast({ title: "Preset usunięty" });
  };

  const resetToDefaultColumns = () => {
    const defaults = getDefaultVisibleKeys(allColumns);
    setTempVisibleColumns(defaults);
    setTempColumnOrder([]);
  };

  const toggleColumnVisibility = (key: string) => {
    setTempVisibleColumns(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
    );
  };

  const filteredColumnsForDialog = allColumns.filter(c =>
    c.key !== "name" &&
    c.label.toLowerCase().includes(columnSearch.toLowerCase())
  );

  const orderedVisibleInDialog = useMemo(() => {
    const visible = filteredColumnsForDialog.filter(c => tempVisibleColumns.includes(c.key));
    if (tempColumnOrder.length > 0) {
      const orderMap = new Map(tempColumnOrder.map((k, i) => [k, i]));
      return [...visible].sort((a, b) => (orderMap.get(a.key) ?? 999) - (orderMap.get(b.key) ?? 999));
    }
    return visible;
  }, [filteredColumnsForDialog, tempVisibleColumns, tempColumnOrder]);
  const hiddenInDialog = filteredColumnsForDialog.filter(c => !tempVisibleColumns.includes(c.key));

  // Drag & drop reorder in dialog
  const handleDialogDragStart = (key: string) => setDraggedColKey(key);
  const handleDialogDragOver = (e: React.DragEvent, targetKey: string) => {
    e.preventDefault();
    if (!draggedColKey || draggedColKey === targetKey) return;
    setTempColumnOrder(prev => {
      const visible = allColumns.filter(c => c.key !== "name" && tempVisibleColumns.includes(c.key));
      let currentOrder = prev.length > 0 ? [...prev] : visible.map(c => c.key);
      visible.forEach(c => { if (!currentOrder.includes(c.key)) currentOrder.push(c.key); });
      currentOrder = currentOrder.filter(k => tempVisibleColumns.includes(k));
      const fromIdx = currentOrder.indexOf(draggedColKey);
      const toIdx = currentOrder.indexOf(targetKey);
      if (fromIdx === -1 || toIdx === -1) return prev;
      currentOrder.splice(fromIdx, 1);
      currentOrder.splice(toIdx, 0, draggedColKey);
      return currentOrder;
    });
  };
  const handleDialogDragEnd = () => setDraggedColKey(null);

  // Table header drag & drop
  const handleHeaderDragStart = (key: string) => setDraggedColKey(key);
  const handleHeaderDragOver = (e: React.DragEvent) => { e.preventDefault(); };
  const handleHeaderDrop = (targetKey: string) => {
    if (!draggedColKey || draggedColKey === targetKey) return;
    const cols = allColumns.filter(c => c.key !== "name" && visibleColumns.includes(c.key));
    let currentOrder = columnOrder.length > 0 ? [...columnOrder] : cols.map(c => c.key);
    cols.forEach(c => { if (!currentOrder.includes(c.key)) currentOrder.push(c.key); });
    currentOrder = currentOrder.filter(k => visibleColumns.includes(k));
    const fromIdx = currentOrder.indexOf(draggedColKey);
    const toIdx = currentOrder.indexOf(targetKey);
    if (fromIdx === -1 || toIdx === -1) return;
    currentOrder.splice(fromIdx, 1);
    currentOrder.splice(toIdx, 0, draggedColKey);
    setColumnOrder(currentOrder);
    localStorage.setItem(COLUMN_ORDER_KEY, JSON.stringify(currentOrder));
    setDraggedColKey(null);
  };

  // Get cell value for a column
  const getCellValue = (c: Client, colKey: string) => {
    const ci = contactInfo[c.id];
    const val = clientValues[c.id];
    const sd = serviceDates[c.id];
    const dc = clientDealCounts[c.id];
    const as = clientActivityStats[c.id];

    switch (colKey) {
      case "client_type":
        return <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{c.client_type === "company" ? "Firma" : "Osoba"}</Badge>;
      case "phone":
        return ci?.phones?.length ? ci.phones.map((p, i) => (
          <span key={i}>{i > 0 && ", "}<a href={`tel:${p.replace(/\s/g, "")}`} className="hover:text-primary transition-colors" onClick={e => e.stopPropagation()}>{p}</a></span>
        )) : "—";
      case "email":
        return ci?.emails?.length ? ci.emails.map((e, i) => (
          <span key={i}>{i > 0 && ", "}<a href={`mailto:${e}`} className="hover:text-primary transition-colors" onClick={ev => ev.stopPropagation()}>{e}</a></span>
        )) : "—";
      case "address":
        return buildFullAddress(c) || "—";
      case "nip":
        return c.nip || "—";
      case "tags":
        return c.tags?.length ? (
          <div className="flex flex-wrap gap-1">{c.tags.map((t, i) => <Badge key={i} variant="outline" className="text-[10px] px-1 py-0">{t}</Badge>)}</div>
        ) : "—";
      case "value":
        return val && val.net > 0 ? (
          <div>
            <div className="font-semibold">{val.net.toLocaleString("pl-PL", { minimumFractionDigits: 0 })} netto</div>
            <div className="text-[10px] text-muted-foreground">{val.gross.toLocaleString("pl-PL", { minimumFractionDigits: 0 })} brutto</div>
          </div>
        ) : "—";
      case "created_at":
        return new Date(c.created_at).toLocaleDateString("pl-PL");
      case "service_date":
        return sd ? new Date(sd).toLocaleDateString("pl-PL") : "—";
      case "open_deals":
        return dc?.open ?? 0;
      case "won_deals":
        return dc?.won ?? 0;
      case "lost_deals":
        return dc?.lost ?? 0;
      case "next_activity_date":
        return as?.nextDate ? new Date(as.nextDate).toLocaleDateString("pl-PL") : "—";
      case "activities_count":
        return as?.count ?? 0;
      default:
        // Custom field
        if (colKey.startsWith("custom_")) {
          const fieldId = colKey.replace("custom_", "");
          return clientCustomFieldValues[c.id]?.[fieldId] || "—";
        }
        return "—";
    }
  };

  const isCompany = clientType === "company";
  const displayInitials = isCompany
    ? (companyName?.[0] ?? "F").toUpperCase()
    : `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";

  const inputClass = "mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary";

  // Active visible columns (excluding "name" which is always first), respecting order
  const activeColumns = useMemo(() => {
    const visible = allColumns.filter(c => c.key !== "name" && visibleColumns.includes(c.key));
    if (columnOrder.length > 0) {
      const orderMap = new Map(columnOrder.map((k, i) => [k, i]));
      return [...visible].sort((a, b) => (orderMap.get(a.key) ?? 999) - (orderMap.get(b.key) ?? 999));
    }
    return visible;
  }, [allColumns, visibleColumns, columnOrder]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">Klienci</h1>
          <h1 className="text-2xl font-bold">Klienci</h1>
        </div>
        <div className="flex items-center gap-2">
          {selectionMode && selectedIds.size > 0 && (
            <>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={handleExportExcel}>
                <FileSpreadsheet className="h-4 w-4" /> Eksportuj ({selectedIds.size})
              </Button>
              <Button variant="destructive" size="sm" className="gap-1.5" onClick={() => setDeleteDialogOpen(true)}>
                <Trash2 className="h-4 w-4" /> Usuń ({selectedIds.size})
              </Button>
            </>
          )}
          {selectionMode && (
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={exitSelectionMode}>
              <X className="h-4 w-4" /> Anuluj
            </Button>
          )}
          <Button className="gap-2" onClick={() => { resetForm(); setDialogOpen(true); }}>
            <Plus className="h-4 w-4" /> Dodaj klienta
          </Button>
          {!selectionMode && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setSelectionMode(true)} className="gap-2">
                  <CheckSquare className="h-4 w-4" /> Zaznacz
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {/* ADD CLIENT DIALOG */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md p-6 max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary text-xl font-semibold">
                {isCompany ? <Building2 className="h-7 w-7" /> : displayInitials}
              </div>
              <Button
                type="button"
                variant={isCompany ? "default" : "outline"}
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => setClientType(isCompany ? "individual" : "company")}
              >
                {isCompany ? <Building2 className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                {isCompany ? "Firma" : "Osoba prywatna"}
              </Button>
            </div>

            {isCompany ? (
              <>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">NIP</label>
                  <div className="flex gap-2 items-end">
                    <Input value={nip} onChange={e => setNip(e.target.value)} className={`${inputClass} flex-1`} placeholder="0000000000" />
                    <Button type="button" variant="outline" size="sm" className="gap-1 text-xs shrink-0" onClick={handleNipLookup} disabled={nipLoading}>
                      <Search className="h-3.5 w-3.5" />
                      {nipLoading ? "Szukam..." : "GUS"}
                    </Button>
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwa firmy *</label>
                  <Input value={companyName} onChange={e => setCompanyName(e.target.value)} required className={inputClass} />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica / nr domu</label>
                  <Input value={address} onChange={e => setAddress(e.target.value)} className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</label>
                    <Input value={postalCode} onChange={e => setPostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</label>
                    <Input value={city} onChange={e => setCity(e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div className="border-t border-border pt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Przedstawiciel firmy</div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Imię</label>
                    <Input value={repFirstName} onChange={e => setRepFirstName(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwisko</label>
                    <Input value={repLastName} onChange={e => setRepLastName(e.target.value)} className={inputClass} />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Imię *</label>
                    <Input value={firstName} onChange={e => setFirstName(e.target.value)} required className={inputClass} />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwisko</label>
                    <Input value={lastName} onChange={e => setLastName(e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica / nr domu</label>
                  <Input value={address} onChange={e => setAddress(e.target.value)} className={inputClass} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</label>
                    <Input value={postalCode} onChange={e => setPostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</label>
                    <Input value={city} onChange={e => setCity(e.target.value)} className={inputClass} />
                  </div>
                </div>
              </>
            )}

            {/* Phones */}
            {phones.map((p, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="w-28 shrink-0">
                  <Select value={p.label} onValueChange={v => { const n = [...phones]; n[i].label = v; setPhones(n); }}>
                    <SelectTrigger className="h-8 text-xs border-0 border-b border-border rounded-none"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {phoneLabelOptions.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Telefon</label>
                  <Input value={p.phone} onChange={e => { const n = [...phones]; n[i].phone = e.target.value; setPhones(n); }} className={inputClass} />
                </div>
                {phones.length > 1 && (
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setPhones(phones.filter((_, j) => j !== i))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
                {i === phones.length - 1 && (
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setPhones([...phones, { label: "Komórkowy", phone: "" }])}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}

            {/* Emails */}
            {emails.map((em, i) => (
              <div key={i} className="flex items-end gap-2">
                <div className="w-28 shrink-0">
                  <Select value={em.label} onValueChange={v => { const n = [...emails]; n[i].label = v; setEmails(n); }}>
                    <SelectTrigger className="h-8 text-xs border-0 border-b border-border rounded-none"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {emailLabelOptions.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Email</label>
                  <Input type="email" value={em.email} onChange={e => { const n = [...emails]; n[i].email = e.target.value; setEmails(n); }} className={inputClass} />
                </div>
                {emails.length > 1 && (
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setEmails(emails.filter((_, j) => j !== i))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
                {i === emails.length - 1 && (
                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setEmails([...emails, { label: "Prywatny", email: "" }])}>
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}

            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notatki</label>
              <Input value={notes} onChange={e => setNotes(e.target.value)} className={inputClass} placeholder="..." />
            </div>

            {/* Property Type Selection */}
            <div className="border-t border-border pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Home className="h-3.5 w-3.5" />
                Kategoria nieruchomości <span className="text-destructive ml-0.5">*</span>
              </div>
              {!propertyType && (
                <p className="text-[11px] text-destructive/80">Zaznacz jedną z opcji — pole wymagane</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { setPropertyType("nowy_dom"); setModernizacjaDifferentAddress(false); }}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border-2 p-3 text-sm font-medium transition-all ${
                    propertyType === "nowy_dom"
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  <Home className="h-5 w-5" />
                  <span>Nowy dom</span>
                  <span className="text-[10px] font-normal opacity-70">budowa / działka</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPropertyType("modernizacja")}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border-2 p-3 text-sm font-medium transition-all ${
                    propertyType === "modernizacja"
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  <Building2 className="h-5 w-5" />
                  <span>Modernizacja</span>
                  <span className="text-[10px] font-normal opacity-70">istniejący budynek</span>
                </button>
              </div>

              {/* Nowy dom – nr działki + obręb */}
              {propertyType === "nowy_dom" && (
                <div className="mt-1 rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3 animate-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                    <Home className="h-3 w-3" /> Adres działki budowlanej
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nr działki</label>
                      <Input value={housePlotNumber} onChange={e => setHousePlotNumber(e.target.value)} className={inputClass} placeholder="np. 123/4" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Obręb / miejscowość</label>
                      <Input value={houseDistrict} onChange={e => setHouseDistrict(e.target.value)} className={inputClass} placeholder="np. Kowalew" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</label>
                      <Input value={housePostalCode} onChange={e => setHousePostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto / Gmina</label>
                      <Input value={houseCity} onChange={e => setHouseCity(e.target.value)} className={inputClass} />
                    </div>
                  </div>
                </div>
              )}

              {/* Modernizacja */}
              {propertyType === "modernizacja" && (
                <div className="mt-1 rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3 animate-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                    <Building2 className="h-3 w-3" /> Adres modernizowanego budynku
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={modernizacjaDifferentAddress}
                      onCheckedChange={v => setModernizacjaDifferentAddress(!!v)}
                    />
                    <span className="text-[11px] text-foreground">Adres budynku jest inny niż adres kontaktu</span>
                  </label>
                  {modernizacjaDifferentAddress && (
                    <div className="space-y-3 animate-in slide-in-from-top-2 duration-150">
                      <div>
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica i nr domu</label>
                        <Input value={houseAddress} onChange={e => setHouseAddress(e.target.value)} className={inputClass} placeholder="np. ul. Słoneczna 12" />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</label>
                          <Input value={housePostalCode} onChange={e => setHousePostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</label>
                          <Input value={houseCity} onChange={e => setHouseCity(e.target.value)} className={inputClass} />
                        </div>
                      </div>
                    </div>
                  )}
                  {!modernizacjaDifferentAddress && (
                    <p className="text-[11px] text-muted-foreground">Zostanie użyty adres podany w danych kontaktu.</p>
                  )}
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Zapisuję..." : "Dodaj klienta"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* MERGE DIALOG */}
      <Dialog open={mergeDialogOpen} onOpenChange={setMergeDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Scal duplikaty</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Wybierz klienta docelowego. Wszystkie transakcje, kontakty, projekty i pliki zostaną przeniesione do wybranego klienta, a pozostali zostaną usunięci.
          </p>
          {mergeGroup && (
            <div className="space-y-2 mt-2">
              <div className="text-xs text-muted-foreground">
                {mergeGroup.type === "phone" ? "📞" : "✉️"} Wspólna wartość: <strong>{mergeGroup.value}</strong>
              </div>
              {mergeGroup.clients.map(c => (
                <label key={c.id} className="flex items-center gap-3 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50 transition-colors">
                  <input
                    type="radio"
                    name="mergeTarget"
                    value={c.id}
                    checked={mergeTargetId === c.id}
                    onChange={() => setMergeTargetId(c.id)}
                    className="accent-primary"
                  />
                  <span className="text-sm font-medium">{c.name}</span>
                </label>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeDialogOpen(false)}>Anuluj</Button>
            <Button onClick={handleMerge} disabled={!mergeTargetId || merging}>
              {merging ? "Scalanie..." : "Scal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* COLUMN CUSTOMIZATION DIALOG */}
      <Dialog open={columnsDialogOpen} onOpenChange={setColumnsDialogOpen}>
        <DialogContent className="max-w-sm max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="p-4 pb-2 shrink-0">
            <div className="flex items-center justify-between">
              <DialogTitle className="text-base">Dostosuj kolumny</DialogTitle>
              <Button
                variant="outline"
                size="sm"
                className="text-xs h-7 gap-1"
                onClick={() => { setAddingCustomField(true); setNewFieldName(""); setNewFieldType("text"); }}
              >
                <Plus className="h-3 w-3" /> Pole własne
              </Button>
            </div>
          </DialogHeader>

          {/* Inline add custom field form */}
          {addingCustomField && (
            <div className="px-4 pb-2 shrink-0 space-y-2 border-b border-border">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Nowe pole własne</div>
              <Input
                placeholder="Nazwa pola..."
                value={newFieldName}
                onChange={e => setNewFieldName(e.target.value)}
                className="h-8 text-sm"
                autoFocus
                onKeyDown={e => { if (e.key === "Enter") handleAddCustomField(); }}
              />
              <Select value={newFieldType} onValueChange={setNewFieldType}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Tekst</SelectItem>
                  <SelectItem value="number">Liczba</SelectItem>
                  <SelectItem value="date">Data</SelectItem>
                  <SelectItem value="select">Lista wyboru</SelectItem>
                  <SelectItem value="label">Etykieta</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => setAddingCustomField(false)}>Anuluj</Button>
                <Button size="sm" className="text-xs h-7" onClick={handleAddCustomField} disabled={!newFieldName.trim() || savingField}>
                  {savingField ? "Dodaję..." : "Dodaj"}
                </Button>
              </div>
            </div>
          )}

          {/* Presets section */}
          {presets.length > 0 && (
            <div className="px-4 pb-2 shrink-0">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Presety widoku
              </div>
              <div className="space-y-1">
                {presets.map(preset => (
                  <div
                    key={preset.id}
                    className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${activePresetId === preset.id ? 'bg-primary/10 border border-primary/30' : 'hover:bg-muted/50 border border-transparent'}`}
                  >
                    <button
                      className="flex-1 text-left truncate"
                      onClick={() => handleLoadPreset(preset)}
                    >
                      <FolderOpen className="h-3.5 w-3.5 inline mr-1.5 text-muted-foreground" />
                      {preset.name}
                    </button>
                    {activePresetId === preset.id && (
                      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => handleUpdatePreset(preset.id)} title="Nadpisz preset">
                        <Save className="h-3 w-3" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => handleRenamePreset(preset)} title="Zmień nazwę">
                      <Pencil className="h-3 w-3" />
                    </Button>
                    {presetDeleteConfirm === preset.id ? (
                      <div className="flex gap-1 shrink-0">
                        <Button variant="destructive" size="sm" className="h-6 text-[10px] px-2" onClick={() => handleDeletePreset(preset.id)}>Usuń</Button>
                        <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => setPresetDeleteConfirm(null)}>Nie</Button>
                      </div>
                    ) : (
                      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive" onClick={() => setPresetDeleteConfirm(preset.id)} title="Usuń preset">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="px-4 pb-2 shrink-0">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Szukaj..."
                value={columnSearch}
                onChange={e => setColumnSearch(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4">
            {/* Visible columns - draggable */}
            {orderedVisibleInDialog.length > 0 && (
              <div className="mb-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Widoczne ({orderedVisibleInDialog.length}) — przeciągnij aby zmienić kolejność
                </div>
                <div className="space-y-0.5">
                  {orderedVisibleInDialog.map(col => {
                    const isCustom = col.category === "custom";
                    const fieldId = isCustom ? col.key.replace("custom_", "") : null;
                    const isEditing = isCustom && editingFieldId === fieldId;
                    const isDeleting = isCustom && deletingFieldId === fieldId;

                    return (
                      <div
                        key={col.key}
                        draggable={!isEditing}
                        onDragStart={() => handleDialogDragStart(col.key)}
                        onDragOver={(e) => handleDialogDragOver(e, col.key)}
                        onDragEnd={handleDialogDragEnd}
                        className={`flex items-center gap-2 rounded-md px-2 py-1.5 cursor-grab hover:bg-muted/50 transition-colors ${draggedColKey === col.key ? 'opacity-50 bg-muted' : ''}`}
                      >
                        <GripVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <Checkbox
                          checked={true}
                          onCheckedChange={() => toggleColumnVisibility(col.key)}
                        />
                        {isEditing ? (
                          <Input
                            value={editingFieldName}
                            onChange={e => setEditingFieldName(e.target.value)}
                            className="h-6 text-sm flex-1 px-1"
                            autoFocus
                            onKeyDown={e => {
                              if (e.key === "Enter") handleRenameField(fieldId!);
                              if (e.key === "Escape") setEditingFieldId(null);
                            }}
                            onBlur={() => handleRenameField(fieldId!)}
                          />
                        ) : (
                          <span className="text-sm flex-1">{col.label}</span>
                        )}
                        {isCustom && !isEditing && !isDeleting && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={(e) => { e.stopPropagation(); setEditingFieldId(fieldId); setEditingFieldName(col.label); }} title="Zmień nazwę">
                              <Pencil className="h-2.5 w-2.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-5 w-5 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); setDeletingFieldId(fieldId); }} title="Usuń pole">
                              <Trash2 className="h-2.5 w-2.5" />
                            </Button>
                          </div>
                        )}
                        {isDeleting && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button variant="destructive" size="sm" className="h-5 text-[10px] px-2" onClick={() => handleDeleteField(fieldId!)}>Usuń</Button>
                            <Button variant="ghost" size="sm" className="h-5 text-[10px] px-2" onClick={() => setDeletingFieldId(null)}>Nie</Button>
                          </div>
                        )}
                        {!isCustom && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-normal shrink-0">Standard</Badge>
                        )}
                        {isCustom && !isDeleting && !isEditing && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-normal shrink-0">Własne</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Hidden columns */}
            {hiddenInDialog.length > 0 && (
              <div className="mb-3">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Niewidoczne
                </div>
                <div className="space-y-0.5">
                  {hiddenInDialog.map(col => {
                    const isCustom = col.category === "custom";
                    const fieldId = isCustom ? col.key.replace("custom_", "") : null;
                    const isEditing = isCustom && editingFieldId === fieldId;
                    const isDeleting = isCustom && deletingFieldId === fieldId;

                    return (
                      <div
                        key={col.key}
                        className="flex items-center gap-2.5 rounded-md px-2 py-1.5 cursor-pointer hover:bg-muted/50 transition-colors"
                      >
                        <Checkbox
                          checked={false}
                          onCheckedChange={() => toggleColumnVisibility(col.key)}
                        />
                        {isEditing ? (
                          <Input
                            value={editingFieldName}
                            onChange={e => setEditingFieldName(e.target.value)}
                            className="h-6 text-sm flex-1 px-1"
                            autoFocus
                            onKeyDown={e => {
                              if (e.key === "Enter") handleRenameField(fieldId!);
                              if (e.key === "Escape") setEditingFieldId(null);
                            }}
                            onBlur={() => handleRenameField(fieldId!)}
                          />
                        ) : (
                          <span className="text-sm flex-1 text-muted-foreground">{col.label}</span>
                        )}
                        {isCustom && !isEditing && !isDeleting && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={(e) => { e.stopPropagation(); setEditingFieldId(fieldId); setEditingFieldName(col.label); }} title="Zmień nazwę">
                              <Pencil className="h-2.5 w-2.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-5 w-5 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); setDeletingFieldId(fieldId); }} title="Usuń pole">
                              <Trash2 className="h-2.5 w-2.5" />
                            </Button>
                          </div>
                        )}
                        {isDeleting && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button variant="destructive" size="sm" className="h-5 text-[10px] px-2" onClick={() => handleDeleteField(fieldId!)}>Usuń</Button>
                            <Button variant="ghost" size="sm" className="h-5 text-[10px] px-2" onClick={() => setDeletingFieldId(null)}>Nie</Button>
                          </div>
                        )}
                        {!isCustom && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-normal shrink-0">Standard</Badge>
                        )}
                        {isCustom && !isDeleting && !isEditing && (
                          <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-normal shrink-0">Własne</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="border-t p-3 flex flex-col gap-2 shrink-0">
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" className="text-xs" onClick={resetToDefaultColumns}>
                Domyślne kolumny
              </Button>
              <Button variant="outline" size="sm" className="text-xs gap-1" onClick={handleSaveAsPreset}>
                <Save className="h-3 w-3" /> Zapisz jako preset
              </Button>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setColumnsDialogOpen(false)}>
                Anuluj
              </Button>
              <Button size="sm" onClick={saveColumnSettings}>
                Zastosuj
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* PRESET NAME DIALOG */}
      <Dialog open={presetNameDialogOpen} onOpenChange={setPresetNameDialogOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-base">{editingPresetId ? "Zmień nazwę presetu" : "Zapisz nowy preset"}</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Nazwa presetu..."
            value={presetNameValue}
            onChange={e => setPresetNameValue(e.target.value)}
            className="h-9"
            autoFocus
            onKeyDown={e => { if (e.key === "Enter") handleConfirmPresetName(); }}
          />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setPresetNameDialogOpen(false)}>Anuluj</Button>
            <Button size="sm" onClick={handleConfirmPresetName} disabled={!presetNameValue.trim()}>
              {editingPresetId ? "Zapisz" : "Utwórz"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* BULK DELETE CONFIRM */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Usunąć {selectedIds.size} klientów?</AlertDialogTitle>
            <AlertDialogDescription>
              Ta operacja usunie zaznaczonych klientów wraz z ich kontaktami. Transakcje, projekty i inne powiązane dane mogą zostać osierocone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Anuluj</AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Usuń
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

        <>
          <div className="flex items-center gap-4">
            <Tabs value={clientTypeFilter} onValueChange={(v) => setClientTypeFilter(v as any)}>
              <TabsList className="h-8">
                <TabsTrigger value="individual" className="text-xs px-3 h-7 gap-1"><User className="h-3 w-3" /> Osoby prywatne</TabsTrigger>
                <TabsTrigger value="company" className="text-xs px-3 h-7 gap-1"><Building2 className="h-3 w-3" /> Firmy</TabsTrigger>
                <TabsTrigger value="all" className="text-xs px-3 h-7 gap-1"><Users className="h-3 w-3" /> Wszystkie</TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="relative max-w-xs flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Szukaj..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-8 text-sm" />
            </div>
            {/* Preset quick-switch */}
            {presets.length > 0 && !selectionMode && (
              <div className="flex items-center gap-0.5">
                {presets.map(preset => (
                  <button
                    key={preset.id}
                    className={`text-[11px] px-2 py-1 rounded transition-colors ${activePresetId === preset.id ? 'bg-muted text-foreground font-medium' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
                    onClick={() => handleLoadPreset(preset)}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Filters */}
          <QuickFilters
            fields={clientFilterFields}
            conditions={filterConditions}
            onChange={setFilterConditions}
          />

          {/* Duplicate warning */}
          {duplicates.length > 0 && (
            <Card className="border-warning/50 bg-warning/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm text-warning">
                  <AlertTriangle className="h-4 w-4" />
                  Wykryto potencjalne duplikaty ({duplicates.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {duplicates.map((d, i) => (
                  <div key={i} className="rounded-lg border border-border/50 p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="font-medium">
                        {d.type === "phone" ? "📞" : "✉️"} {d.value}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1 text-xs h-7"
                        onClick={() => {
                          setMergeGroup(d);
                          setMergeTargetId(d.clients[0]?.id ?? "");
                          setMergeDialogOpen(true);
                        }}
                      >
                        <Merge className="h-3 w-3" /> Scal
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {d.clients.map(c => (
                        <Link key={c.id} to={`/clients/${c.id}`}>
                          <Badge variant="secondary" className="text-[10px] cursor-pointer hover:bg-primary/10">
                            {c.name}
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card className="border-border/50">
            <CardContent className="p-0">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="h-8">
                    {selectionMode && (
                      <TableHead className="w-8 px-2">
                        <Checkbox
                          checked={filteredByType.length > 0 && selectedIds.size === filteredByType.length}
                          onCheckedChange={toggleSelectAll}
                        />
                      </TableHead>
                    )}
                    {/* Name - always visible */}
                    <TableHead className="px-2 relative group" style={columnWidths["name"] ? { width: columnWidths["name"], minWidth: columnWidths["name"], maxWidth: columnWidths["name"] } : undefined}>
                      <button onClick={() => handleSort("name")} className="flex items-center hover:text-foreground transition-colors text-xs">
                        Nazwa {getSortIcon("name")}
                      </button>
                      <div className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize opacity-0 group-hover:opacity-100 hover:bg-primary/40 transition-all" onMouseDown={e => startResize("name", e)} />
                    </TableHead>
                    {/* Dynamic columns - draggable + resizable */}
                    {activeColumns.map(col => {
                      const sortable = ["name", "client_type", "address", "value", "created_at", "service_date"].includes(col.key);
                      const w = columnWidths[col.key];
                      return (
                        <TableHead
                          key={col.key}
                          className={`px-2 relative group select-none ${col.key === "value" ? "text-right" : ""}`}
                          style={w ? { width: w, minWidth: w, maxWidth: w } : undefined}
                          draggable
                          onDragStart={() => handleHeaderDragStart(col.key)}
                          onDragOver={handleHeaderDragOver}
                          onDrop={() => handleHeaderDrop(col.key)}
                          onDragEnd={() => setDraggedColKey(null)}
                        >
                          <div className={`flex items-center ${col.key === "value" ? "justify-end" : ""} ${draggedColKey === col.key ? "opacity-50" : ""}`}>
                            {sortable ? (
                              <button onClick={() => handleSort(col.key)} className={`flex items-center hover:text-foreground transition-colors text-xs cursor-grab ${col.key === "value" ? "justify-end ml-auto" : ""}`}>
                                {col.label} {getSortIcon(col.key)}
                              </button>
                            ) : (
                              <span className="text-xs cursor-grab">{col.label}</span>
                            )}
                          </div>
                          <div className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize opacity-0 group-hover:opacity-100 hover:bg-primary/40 transition-all" onMouseDown={e => startResize(col.key, e)} />
                        </TableHead>
                      );
                    })}
                    {/* Settings gear */}
                    <TableHead className="w-8 px-1">
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={openColumnsDialog}>
                        <Settings className="h-3.5 w-3.5" />
                      </Button>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {finalClients.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={activeColumns.length + (selectionMode ? 3 : 2)} className="text-center py-6 text-muted-foreground text-xs">
                        <Building2 className="mx-auto mb-1 h-6 w-6" />
                        {filterConditions.length > 0 ? "Brak klientów spełniających warunki filtrów." : "Brak klientów. Dodaj pierwszego klienta."}
                      </TableCell>
                    </TableRow>
                  ) : finalClients.map(c => (
                    <TableRow key={c.id} className="cursor-pointer hover:bg-muted/50 h-9">
                      {selectionMode && (
                        <TableCell className="px-2 py-1" onClick={e => e.stopPropagation()}>
                          <Checkbox
                            checked={selectedIds.has(c.id)}
                            onCheckedChange={() => toggleSelection(c.id)}
                          />
                        </TableCell>
                      )}
                      {/* Name - always visible */}
                      <TableCell className="px-2 py-1">
                        <Link to={`/clients/${c.id}`} className="font-medium text-primary hover:underline flex items-center gap-1.5 text-xs">
                          {c.client_type === "company" ? <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" /> : <User className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                          {c.name}
                        </Link>
                      </TableCell>
                      {/* Dynamic columns */}
                      {activeColumns.map(col => {
                        const w = columnWidths[col.key];
                        return (
                          <TableCell
                            key={col.key}
                            className={`px-2 py-1 overflow-hidden ${col.key === "value" ? "text-right" : ""} ${["phone", "email", "address"].includes(col.key) ? "text-muted-foreground truncate" : "text-muted-foreground"}`}
                            style={w ? { width: w, minWidth: w, maxWidth: w } : undefined}
                          >
                            {getCellValue(c, col.key)}
                          </TableCell>
                        );
                      })}
                      {/* Empty cell for gear column */}
                      <TableCell className="w-8 px-1">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={e => e.stopPropagation()}>
                              <MoreVertical className="h-3.5 w-3.5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to={`/clients/${c.id}`} className="gap-2">
                                <User className="h-3.5 w-3.5" /> Profil klienta
                              </Link>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>

    </div>
  );
}
