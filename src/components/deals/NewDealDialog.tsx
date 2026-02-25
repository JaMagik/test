import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { UserPlus, Users, ArrowRight, ArrowLeft, ClipboardCheck, Building2, User, Search, Plus, Trash2, Banknote, FileCheck, ChevronDown, Target } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { logTimelineEvent } from "@/utils/timelineLogger";
import GroupedScopeTypePicker from "./GroupedScopeTypePicker";
import { getActivityCfg, ACTIVITY_TYPE_MAP } from "@/utils/activityConfig";
import { useWizardConfig, isFieldVisible, isFieldRequired, getFieldHint } from "@/hooks/useWizardConfig";
import { PRIORITY_OPTIONS as UNIFIED_PRIORITY_OPTIONS } from "@/utils/priorityConfig";
import { cn } from "@/lib/utils";

interface ScopeTypeDef {
  id: string;
  name: string;
  color: string;
  scope_group: string;
}

interface NewDealDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
  firstStageId: string | null;
  pipelineId: string;
}

type Step = "client" | "deal" | "technical" | "task";
// Steps 3-4 are dynamic: step 3 only when audit templates selected, step 4 only when step 3 exists

type PhoneRow = { label: string; phone: string };
type EmailRow = { label: string; email: string };

interface PaymentTypeEntry {
  type: "gotowka" | "dotacja";
  subtype: string;
}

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

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  gotowka: "Gotówka",
  dotacja: "Dotacja",
};

const PAYMENT_SUBTYPE_LABELS: Record<string, string> = {
  nowy_budynek: "Nowy budynek",
  modernizacja: "Modernizacja",
  prefinansowanie: "Prefinansowanie",
  gotowka_dotacja: "Gotówka",
  pit: "PIT",
};

export default function NewDealDialog({ open, onOpenChange, onCreated, firstStageId, pipelineId }: NewDealDialogProps) {
  const { user } = useAuth();
  const { config: wizardConfig, loading: wizardLoading } = useWizardConfig();
  const [step, setStep] = useState<Step>("client");
  const [clientMode, setClientMode] = useState<"new" | "existing">("new");
  const [clients, setClients] = useState<any[]>([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [search, setSearch] = useState("");
  const [scopeTypeDefs, setScopeTypeDefs] = useState<ScopeTypeDef[]>([]);

  // Client fields - unified with Clients page
  const [clientType, setClientType] = useState("individual");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [nip, setNip] = useState("");
  const [nipLoading, setNipLoading] = useState(false);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [clientNotes, setClientNotes] = useState("");
  const [phones, setPhones] = useState<PhoneRow[]>([{ label: "Komórkowy", phone: "" }]);
  const [emails, setEmails] = useState<EmailRow[]>([{ label: "Prywatny", email: "" }]);
  const [repFirstName, setRepFirstName] = useState("");
  const [repLastName, setRepLastName] = useState("");

  // Property type for new client
  const [propertyType, setPropertyType] = useState<"" | "nowy_dom" | "modernizacja">("");
  const [housePlotNumber, setHousePlotNumber] = useState("");
  const [houseDistrict, setHouseDistrict] = useState("");
  const [houseCity, setHouseCity] = useState("");
  const [housePostalCode, setHousePostalCode] = useState("");
  const [houseAddress, setHouseAddress] = useState("");
  const [modernizacjaDifferentAddress, setModernizacjaDifferentAddress] = useState(false);

  // Deal fields
  const [dealTitle, setDealTitle] = useState("");
  const [selectedScopeTypes, setSelectedScopeTypes] = useState<string[]>([]);
  const [scopeTypeError, setScopeTypeError] = useState(false);
  const [dealValue, setDealValue] = useState("");
  const [dealNotes, setDealNotes] = useState("");
  const [source, setSource] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  // Payment type
  const [paymentTypes, setPaymentTypes] = useState<PaymentTypeEntry[]>([]);

  // Audit templates
  const [auditTemplates, setAuditTemplates] = useState<any[]>([]);
  // Task type definitions (from DB)
  const [taskTypeDefs, setTaskTypeDefs] = useState<{ id: string; name: string; icon: string; default_due_days: number | null; default_time: string | null }[]>([]);
  const [selectedAuditTemplateIds, setSelectedAuditTemplateIds] = useState<string[]>([]);

  // Technical / audit fields (removed hardcoded params)

  // Prefinancing fields
  const [programName, setProgramName] = useState("Czyste Powietrze");
  const [requestedAmount, setRequestedAmount] = useState("");

  // Audit template field values (templateId -> fieldId -> value)
  const [auditFieldValues, setAuditFieldValues] = useState<Record<string, Record<string, any>>>({});

  // Task fields
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const [firstTaskDueDate, setFirstTaskDueDate] = useState(tomorrow.toISOString().split("T")[0]);
  const [firstTaskDueMode, setFirstTaskDueMode] = useState<"specific" | "relative">("specific");
  const [firstTaskRelativeDays, setFirstTaskRelativeDays] = useState<number>(1);
  const [firstTaskDueTime, setFirstTaskDueTime] = useState("09:00");
  const [firstTaskPriority, setFirstTaskPriority] = useState("medium");
  const [firstTaskAssignees, setFirstTaskAssignees] = useState<string[]>([]);
  const [allProfiles, setAllProfiles] = useState<{ user_id: string; full_name: string }[]>([]);
  const [firstTaskType, setFirstTaskType] = useState<string>("call");
  const [ccUsers, setCcUsers] = useState<string[]>([]);
  const [assigneeMode, setAssigneeMode] = useState<"group" | "user">("group");
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [userGroups, setUserGroups] = useState<{ id: string; name: string }[]>([]);
  const [goalDefs, setGoalDefs] = useState<{ id: string; label: string; activity_types: string[] }[]>([]);
  const [selectedGoalId, setSelectedGoalId] = useState<string>("");

  // Created deal ID (for step 3+)
  const [createdDealId, setCreatedDealId] = useState<string | null>(null);

  // Pipeline stages for auto-mapping
  const [pipelineStages, setPipelineStages] = useState<{ id: string; name: string; sort_order: number }[]>([]);

  const inputClass = "h-9 text-sm border-0 border-b border-border rounded-none focus-visible:ring-0 focus-visible:border-primary px-0";

  useEffect(() => {
    if (open) {
      loadClients();
      loadScopeTypes();
      loadAuditTemplates();
      loadProfiles();
      loadHandlowcy();
      loadTaskTypeDefs();
      loadUserGroups();
      loadPipelineStages();
      loadGoalDefs();
    }
  }, [open]);

  const loadGoalDefs = async () => {
    const { data } = await supabase.from("activity_goal_definitions").select("id, label, activity_types").eq("is_active", true).order("sort_order");
    setGoalDefs((data as any) ?? []);
  };

  const loadPipelineStages = async () => {
    const { data } = await supabase.from("pipeline_stages").select("id, name, sort_order").eq("pipeline_id", pipelineId).order("sort_order");
    setPipelineStages((data as any) ?? []);
  };

  // Apply wizard config defaults after config loads and dialog opens
  useEffect(() => {
    if (open && !wizardLoading) {
      resetForm();
    }
  }, [open, wizardLoading]);

  // Auto-select "Pierwszy kontakt" goal when goals load and default type is call
  useEffect(() => {
    if (goalDefs.length > 0 && firstTaskType === "call" && !selectedGoalId) {
      const defaultGoal = goalDefs.find(g => g.label === "Pierwszy kontakt" && g.activity_types.includes("call"));
      if (defaultGoal) setSelectedGoalId(defaultGoal.id);
    }
  }, [goalDefs]);

  // Load users with Handlowiec role for auto-assignment
  const [handlowcyIds, setHandlowcyIds] = useState<string[]>([]);
  const loadHandlowcy = async () => {
    const { data } = await supabase.from("user_roles").select("user_id").eq("role", "handlowiec" as any);
    setHandlowcyIds((data ?? []).map((r: any) => r.user_id));
  };

  const loadUserGroups = async () => {
    const { data } = await supabase.from("user_groups").select("id, name").order("name");
    setUserGroups((data as any) ?? []);
  };

  const resetForm = () => {
    setStep("client");
    setClientMode("new");
    setSelectedClientId("");
    setClientType("individual");
    setFirstName(""); setLastName("");
    setCompanyName(""); setNip("");
    setAddress(""); setCity(""); setPostalCode("");
    setClientNotes("");
    setPhones([{ label: "Komórkowy", phone: "" }]);
    setEmails([{ label: "Prywatny", email: "" }]);
    setRepFirstName(""); setRepLastName("");
    setPropertyType("");
    setHousePlotNumber(""); setHouseDistrict(""); setHouseAddress(""); setHouseCity(""); setHousePostalCode("");
    setModernizacjaDifferentAddress(false);
    setDealTitle("");
    setSelectedScopeTypes([]);
    setScopeTypeError(false);
    setClientErrors({});
    setDealValue("");
    setDealNotes("");
    setSource("");
    setSearch("");
    setPaymentTypes([]);
    setSelectedAuditTemplateIds(wizardConfig.steps.technical.options?.defaultTemplateIds ?? []);
    setAuditFieldValues({});
    setProgramName("Czyste Powietrze");
    setRequestedAmount("");
    const tmrw = new Date(); tmrw.setDate(tmrw.getDate() + 1);
    setFirstTaskDueDate(tmrw.toISOString().split("T")[0]);
    setFirstTaskDueMode("specific");
    setFirstTaskRelativeDays(1);
    setFirstTaskDueTime("09:00");
    setFirstTaskPriority("medium");
    setFirstTaskAssignees([]);
    setSelectedGoalId("");
    // Apply wizard config defaults for step 4
    const taskOpts = wizardConfig.steps.task.options ?? {};
    setFirstTaskType(taskOpts.defaultActivityType ?? "call");
    const defaultGroupId = taskOpts.defaultGroupId ?? null;
    setSelectedGroupId(defaultGroupId);
    setAssigneeMode(defaultGroupId ? "group" : "user");
    setCcUsers([]);
    setCreatedDealId(null);
  };

  const loadTaskTypeDefs = async () => {
    const { data } = await supabase.from("task_type_definitions").select("*").eq("is_active", true).order("sort_order");
    setTaskTypeDefs((data as any) ?? []);
    if (data && data.length > 0 && !firstTaskType) {
      setFirstTaskType(data[0].name);
    }
  };

  const loadProfiles = async () => {
    const { data } = await supabase.from("profiles").select("user_id, full_name").order("full_name");
    setAllProfiles(data ?? []);
  };

  const loadClients = async () => {
    const { data } = await supabase.from("clients").select("id, name, client_type").order("name");
    setClients(data ?? []);
  };

  const loadScopeTypes = async () => {
    const { data } = await supabase.from("scope_type_definitions").select("*").eq("is_active", true).order("sort_order");
    setScopeTypeDefs((data as any) ?? []);
  };

  const loadAuditTemplates = async () => {
    const { data } = await supabase.from("audit_template_definitions").select("*").eq("is_active", true).order("sort_order");
    setAuditTemplates((data as any) ?? []);
  };

  const toggleAuditTemplate = (id: string) => {
    setSelectedAuditTemplateIds(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const filteredClients = clients.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));

  const toggleScopeType = (id: string) => {
    setSelectedScopeTypes(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
    setScopeTypeError(false);
  };

  // Payment type helpers
  const hasPaymentType = (type: string) => paymentTypes.some(p => p.type === type);

  const togglePaymentType = (type: "gotowka" | "dotacja") => {
    // Mutually exclusive: only one main type at a time
    if (hasPaymentType(type)) {
      setPaymentTypes([]);
    } else {
      setPaymentTypes([{ type, subtype: "" }]);
    }
  };

  const setPaymentSubtype = (type: string, subtype: string) => {
    setPaymentTypes(prev => prev.map(p => p.type === type ? { ...p, subtype } : p));
  };

  const getPaymentSubtype = (type: string) => paymentTypes.find(p => p.type === type)?.subtype ?? "";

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

  const handleNextFromClient = async () => {
    if (clientMode === "new") {
      const isCompany = clientType === "company";
      const errors: Record<string, string> = {};

      if (isCompany) {
        const cleanNip = nip.replace(/[^0-9]/g, "");
        if (!cleanNip) {
          errors.nip = "NIP jest wymagany dla firmy";
        } else if (cleanNip.length !== 10) {
          errors.nip = "NIP musi mieć dokładnie 10 cyfr";
        }
        if (!companyName.trim()) {
          errors.companyName = "Nazwa firmy jest wymagana";
        }
      } else {
        if (!firstName.trim()) {
          errors.firstName = "Imię jest wymagane";
        }
      }

      // Validate email format if provided
      const filledEmails = emails.filter(e => e.email.trim());
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      filledEmails.forEach((e, i) => {
        if (!emailRegex.test(e.email.trim())) {
          errors[`email_${i}`] = "Niepoprawny format adresu e-mail";
        }
      });

      // Validate phone format if provided
      const filledPhones = phones.filter(p => p.phone.trim());
      filledPhones.forEach((p, i) => {
        const cleanPhone = p.phone.replace(/[^0-9+]/g, "");
        if (cleanPhone.length < 7) {
          errors[`phone_${i}`] = "Numer telefonu jest za krótki (min. 7 cyfr)";
        }
      });


      setClientErrors(errors);
      if (Object.keys(errors).length > 0) {
        toast({ title: "Uzupełnij wymagane pola", description: "Popraw zaznaczone błędy przed kontynuacją", variant: "destructive" });
        return;
      }

      if (!propertyType) {
        toast({ title: "Wybierz kategorię nieruchomości", description: "Zaznacz 'Nowy dom' lub 'Modernizacja' przed kontynuacją", variant: "destructive" });
        return;
      }

      const fullName = isCompany ? companyName.trim() : `${firstName} ${lastName}`.trim();

      // If client already created (user went back to step 1), update instead of insert
      if (selectedClientId && clientMode === "new") {
        await supabase.from("clients").update({
          name: fullName,
          client_type: clientType,
          nip: nip || null,
          address: address || null,
          city: city || null,
          postal_code: postalCode || null,
          notes: clientNotes || null,
        }).eq("id", selectedClientId);
      } else {
        const { data: newClient, error } = await supabase.from("clients").insert({
          name: fullName,
          client_type: clientType,
          nip: nip || null,
          address: address || null,
          city: city || null,
          postal_code: postalCode || null,
          notes: clientNotes || null,
          created_by: user?.id,
        }).select("id").single();
        if (error || !newClient) {
          toast({ title: "Błąd", description: error?.message, variant: "destructive" });
          return;
        }
        setSelectedClientId(newClient.id);

        // Log client_created timeline event
        await logTimelineEvent({
          eventType: "client_created",
          title: `Utworzono klienta: ${fullName}`,
          clientId: newClient.id,
          entityType: "client",
          entityId: newClient.id,
          userId: user?.id,
        });
      }

      const contactFirstName = isCompany ? repFirstName : firstName;
      const contactLastName = isCompany ? repLastName : lastName;
      const primaryPhone = phones.find(p => p.phone.trim())?.phone?.trim() || null;
      const primaryEmail = emails.find(e => e.email.trim())?.email?.trim() || null;

      const { data: newContact } = await supabase.from("contacts").insert({
        client_id: selectedClientId,
        first_name: contactFirstName || fullName,
        last_name: contactLastName,
        phone: primaryPhone,
        email: primaryEmail,
        is_primary: true,
      }).select("id").single();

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

      // Save property if selected
      if (propertyType === "nowy_dom" && (housePlotNumber.trim() || houseCity.trim())) {
        const addr = [housePlotNumber.trim(), houseDistrict.trim()].filter(Boolean).join(", ") || "—";
        await supabase.from("properties").insert({
          client_id: selectedClientId,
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
            client_id: selectedClientId,
            address: modrAddr,
            city: modrCity || null,
            postal_code: modrPostal || null,
            label: "Modernizacja – istniejący budynek",
          } as any);
        }
      }

      setDealTitle(fullName);
    } else {
      if (!selectedClientId) {
        toast({ title: "Wybierz klienta", variant: "destructive" });
        return;
      }
      const client = clients.find(c => c.id === selectedClientId);
      if (client) setDealTitle(client.name);
    }
    setStep("deal");
  };

  const wantPrefinancing = paymentTypes.some(p => p.type === "dotacja" && p.subtype === "prefinansowanie");
  const hasDotacja = paymentTypes.some(p => p.type === "dotacja");

  // When dotacja is selected, technical step is mandatory (driven by wizard config)
  const technicalOpts = wizardConfig.steps.technical.options ?? {};
  const hasTechnicalStep = technicalOpts.showStep !== false && (
    technicalOpts.condition === "always" ||
    (technicalOpts.condition !== "never" && hasDotacja)
  );

  // Auto-select audit templates relevant to selected scope types when dotacja is active
  const getAutoAuditTemplates = () => {
    if (!hasDotacja) return [];
    // Return templates matching scope types, or all active templates if no scope match
    const matching = auditTemplates.filter((t: any) =>
      (t.scope_type_ids ?? []).length === 0 || (t.scope_type_ids ?? []).some((s: string) => selectedScopeTypes.includes(s))
    );
    return matching.length > 0 ? matching : auditTemplates;
  };

  const handleNextFromDeal = async () => {
    // Validate required fields from wizard config
    if (isFieldRequired(wizardConfig, "deal", "dealTitle") && !dealTitle.trim()) {
      toast({ title: "Podaj tytuł transakcji", variant: "destructive" });
      return;
    }
    if (isFieldRequired(wizardConfig, "deal", "scopeTypes") && selectedScopeTypes.length === 0) {
      setScopeTypeError(true);
      toast({ title: "Wybierz co najmniej jeden typ zakresu", variant: "destructive" });
      return;
    }
    if (isFieldRequired(wizardConfig, "deal", "paymentType") && paymentTypes.length === 0) {
      toast({ title: "Wybierz typ finansowania", variant: "destructive" });
      return;
    }

    const dealPayload = {
      title: dealTitle,
      client_id: selectedClientId,
      scope_types: selectedScopeTypes,
      value: dealValue ? parseFloat(dealValue) : null,
      notes: dealNotes || null,
      source: source || null,
      pipeline_id: pipelineId,
      pipeline_stage_id: firstStageId,
      payment_type: paymentTypes.length > 0 ? paymentTypes : null,
    } as any;

    // If deal already created (user went back), UPDATE instead of INSERT
    if (createdDealId) {
      const { error } = await supabase.from("deals").update(dealPayload).eq("id", createdDealId);
      if (error) {
        toast({ title: "Błąd aktualizacji", description: error.message, variant: "destructive" });
        return;
      }
    } else {
      const { data: newDeal, error } = await supabase.from("deals").insert(dealPayload).select("id").single();
      if (error || !newDeal) {
        toast({ title: "Błąd", description: error?.message, variant: "destructive" });
        return;
      }
      setCreatedDealId(newDeal.id);

      // Log deal_created timeline event (only on first creation)
      await logTimelineEvent({
        eventType: "deal_created",
        title: `Utworzono transakcję: ${dealTitle}`,
        clientId: selectedClientId,
        dealId: newDeal.id,
        entityType: "deal",
        entityId: newDeal.id,
        userId: user?.id,
      });
    }

    const activeDealId = createdDealId || (await supabase.from("deals").select("id").eq("client_id", selectedClientId).eq("title", dealTitle).order("created_at", { ascending: false }).limit(1).single()).data?.id;

    // If dotacja selected: auto-create deal_audits for matching templates (only if not already created)
    if (hasDotacja && activeDealId) {
      const templatesToAttach = getAutoAuditTemplates();
      for (const tmpl of templatesToAttach) {
        const { data: existing } = await supabase.from("deal_audits").select("id").eq("deal_id", activeDealId).eq("template_id", tmpl.id).maybeSingle();
        if (!existing) {
          await supabase.from("deal_audits").insert({
            deal_id: activeDealId,
            template_id: tmpl.id,
            field_values: {},
            status: "draft",
          } as any);
        }
      }
      setSelectedAuditTemplateIds(templatesToAttach.map((t: any) => t.id));
    }

    setStep(hasTechnicalStep ? "technical" : "task");
  };

  const handleNextFromTechnical = async () => {
    if (!createdDealId) return;

    // Validate required fields in audit templates
    if (hasDotacja && selectedAuditTemplateIds.length > 0) {
      for (const templateId of selectedAuditTemplateIds) {
        const template = auditTemplates.find((t: any) => t.id === templateId);
        if (!template) continue;
        const fields: any[] = Array.isArray(template.fields) ? template.fields : [];
        const requiredFields = fields.filter((f: any) => f.required);
        for (const field of requiredFields) {
          const val = auditFieldValues[templateId]?.[field.id];
          const isEmpty = val === undefined || val === null || val === "" || (Array.isArray(val) && val.length === 0);
          if (isEmpty) {
            toast({
              title: "Uzupełnij wymagane pola audytu",
              description: `Pole „${field.label}" w audycie „${template.name}" jest obowiązkowe.`,
              variant: "destructive",
            });
            return;
          }
        }
      }
    }

    // Save audit field values to deal_audits
    if (selectedAuditTemplateIds.length > 0) {
      for (const templateId of selectedAuditTemplateIds) {
        const vals = auditFieldValues[templateId];
        if (vals && Object.keys(vals).length > 0) {
          await supabase.from("deal_audits").update({ field_values: vals as any }).eq("deal_id", createdDealId).eq("template_id", templateId);
        }
      }
    }

    if (wantPrefinancing) {
      await supabase.from("prefinancing_info").insert({
        deal_id: createdDealId,
        program_name: programName,
        requested_amount: requestedAmount ? parseFloat(requestedAmount) : null,
      });
    }

    setStep("task");
  };

  const handleFinish = async () => {
    if (!createdDealId) return;

    // Validate required fields from wizard config for step 4
    const taskStepFields = wizardConfig.steps.task.fields;
    for (const field of taskStepFields) {
      if (!field.visible || !field.required) continue;
      if (field.key === "activityType" && !firstTaskType.trim()) {
        toast({ title: "Wybierz typ działania", variant: "destructive" });
        return;
      }
      if (field.key === "dueDate" && !firstTaskDueDate && firstTaskDueMode === "specific") {
        toast({ title: "Podaj termin", variant: "destructive" });
        return;
      }
    }

    // Calculate actual due date based on mode
    let actualDueDate = firstTaskDueDate;
    if (firstTaskDueMode === "relative") {
      const d = new Date();
      d.setDate(d.getDate() + firstTaskRelativeDays);
      actualDueDate = d.toISOString().split("T")[0];
    }

    const GOAL_TYPE_TITLE_PREFIX: Record<string, string> = {
      call: "Telefon", email: "E-mail", meeting: "Spotkanie",
    };
    const selectedGoal = selectedGoalId && selectedGoalId !== "__other__" ? goalDefs.find(g => g.id === selectedGoalId) : null;
    const taskTitle = selectedGoal
      ? `${GOAL_TYPE_TITLE_PREFIX[firstTaskType] || getActivityCfg(firstTaskType).label}: ${selectedGoal.label}`
      : getActivityCfg(firstTaskType).label;
    const resolvedGoalId = selectedGoal ? selectedGoal.id : null;

    // Guard: check if first activity already exists for this deal
    const { data: existingFirst } = await supabase
      .from("activities")
      .select("id")
      .eq("deal_id", createdDealId)
      .contains("metadata", { first_activity: true } as any)
      .limit(1);

    if (existingFirst && existingFirst.length > 0) {
      // First activity already created – skip to finish
      toast({ title: "Transakcja dodana" });
      onOpenChange(false);
      onCreated();
      return;
    }

    // Determine assignees based on mode
    const metaBase: Record<string, any> = { first_activity: true };
    if (ccUsers.length > 0) metaBase.ccUsers = ccUsers;

    let assignees = firstTaskAssignees;
    if (assigneeMode === "group" && selectedGroupId) {
      await supabase.from("activities").insert({
        deal_id: createdDealId,
        title: taskTitle,
        due_date: actualDueDate || null,
        due_time: firstTaskDueTime || "09:00",
        assigned_to: user?.id,
        assignee_type: "group",
        assignee_group_id: selectedGroupId,
        priority: firstTaskPriority,
        activity_type: firstTaskType as any,
        created_by: user?.id,
        is_done: false,
        goal_id: resolvedGoalId,
        metadata: metaBase,
      });
    } else if (assignees.length > 0) {
      const activityInserts = assignees.map(userId => ({
        deal_id: createdDealId,
        title: taskTitle,
        due_date: actualDueDate || null,
        due_time: firstTaskDueTime || "09:00",
        assigned_to: userId,
        priority: firstTaskPriority,
        activity_type: firstTaskType as any,
        created_by: user?.id,
        is_done: false,
        goal_id: resolvedGoalId,
        metadata: metaBase,
      }));
      await supabase.from("activities").insert(activityInserts);
    } else {
      await supabase.from("activities").insert({
        deal_id: createdDealId,
        title: taskTitle,
        due_date: actualDueDate || null,
        due_time: firstTaskDueTime || "09:00",
        assigned_to: user?.id,
        priority: firstTaskPriority,
        activity_type: firstTaskType as any,
        created_by: user?.id,
        is_done: false,
        goal_id: resolvedGoalId,
        metadata: metaBase,
      });
    }

    // ── Auto-set pipeline stage based on activity type ──
    // Mapping: activity_type -> sort_order of the target stage
    const ACTIVITY_TO_STAGE_SORT: Record<string, number> = {
      call: 1,              // Próby kontaktu
      email: 1,             // Próby kontaktu
      meeting: 3,           // Wizyta umówiona
      visit: 3,             // Wizyta umówiona
      measurement: 4,       // Wizja lokalna / pomiary
      offer_preparation: 5, // Oferta do przygotowania
      follow_up: 7,         // Negocjacje / follow-up
    };

    const targetSortOrder = ACTIVITY_TO_STAGE_SORT[firstTaskType];
    if (targetSortOrder !== undefined) {
      const targetStage = pipelineStages.find(s => s.sort_order === targetSortOrder);
      if (targetStage) {
        await supabase.from("deals").update({ pipeline_stage_id: targetStage.id } as any).eq("id", createdDealId);
        await logTimelineEvent({
          eventType: "deal_stage_changed",
          title: `Ustawiono etap po utworzeniu transakcji: ${targetStage.name}`,
          description: `Na podstawie: ${getActivityCfg(firstTaskType).label}`,
          clientId: selectedClientId,
          dealId: createdDealId,
          entityType: "deal",
          entityId: createdDealId,
          userId: user?.id,
          metadata: {
            new_stage_id: targetStage.id,
            new_stage_name: targetStage.name,
            activity_type: firstTaskType,
            activity_type_label: getActivityCfg(firstTaskType).label,
            auto_set: true,
          },
        });
      }
    }

    toast({ title: "Transakcja dodana" });
    onOpenChange(false);
    onCreated();
  };

  // Goal helpers
  const showGoalPicker = firstTaskType === "call" || firstTaskType === "email" || firstTaskType === "meeting";
  const filteredGoals = goalDefs.filter(g => g.activity_types.includes(firstTaskType));

  // Auto-select default goal "Pierwszy kontakt" when switching to call and no goal selected
  const handleTaskTypeChange = (type: string) => {
    setFirstTaskType(type);
    setSelectedGoalId("");
    // Auto-select "Pierwszy kontakt" for call type
    if (type === "call") {
      const defaultGoal = goalDefs.find(g => g.label === "Pierwszy kontakt" && g.activity_types.includes("call"));
      if (defaultGoal) setSelectedGoalId(defaultGoal.id);
    }
  };

  const STEP_LABELS: Record<Step, string> = {
    client: `Krok 1: ${wizardConfig.steps.client.label}`,
    deal: `Krok 2: ${wizardConfig.steps.deal.label}`,
    technical: `Krok 3: ${wizardConfig.steps.technical.label}${technicalOpts.auditRequired ? " (wymagany)" : ""}`,
    task: hasTechnicalStep ? `Krok 4: ${wizardConfig.steps.task.label}` : `Krok 3: ${wizardConfig.steps.task.label}`,
  };

  const isCompany = clientType === "company";
  const displayInitials = `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{STEP_LABELS[step]}</DialogTitle>
        </DialogHeader>

        {/* ============ STEP 1: CLIENT ============ */}
        {step === "client" && (
          <div className="space-y-4">
            <Tabs value={clientMode} onValueChange={v => setClientMode(v as any)}>
              {((wizardConfig.steps.client.options?.showNewClient ?? true) && (wizardConfig.steps.client.options?.showExisting ?? true)) && (
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="new" className="gap-1.5"><UserPlus className="h-3.5 w-3.5" /> Nowy klient</TabsTrigger>
                  <TabsTrigger value="existing" className="gap-1.5"><Users className="h-3.5 w-3.5" /> Z listy</TabsTrigger>
                </TabsList>
              )}

              <TabsContent value="new" className="space-y-3 mt-3">
                {/* Toggle client type */}
                <div className="flex items-center justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary text-xl font-semibold">
                    {isCompany ? <Building2 className="h-7 w-7" /> : displayInitials}
                  </div>
                  <Button type="button" variant={isCompany ? "default" : "outline"} size="sm" className="gap-1.5 text-xs" onClick={() => setClientType(isCompany ? "individual" : "company")}>
                    {isCompany ? <Building2 className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                    {isCompany ? "Firma" : "Osoba prywatna"}
                  </Button>
                </div>

                {isCompany ? (
                  <>
                    <label className="block">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">NIP *</span>
                      <div className="flex gap-2 items-end">
                        <Input value={nip} onChange={e => { setNip(e.target.value); setClientErrors(prev => { const n = { ...prev }; delete n.nip; return n; }); }} className={`${inputClass} flex-1 ${clientErrors.nip ? "border-destructive" : ""}`} placeholder="0000000000" />
                        <Button type="button" variant="outline" size="sm" className="gap-1 text-xs shrink-0" onClick={handleNipLookup} disabled={nipLoading}>
                          <Search className="h-3.5 w-3.5" />
                          {nipLoading ? "Szukam..." : "GUS"}
                        </Button>
                      </div>
                      {clientErrors.nip && <p className="text-xs text-destructive mt-1">{clientErrors.nip}</p>}
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwa firmy *</span>
                      <Input value={companyName} onChange={e => { setCompanyName(e.target.value); setClientErrors(prev => { const n = { ...prev }; delete n.companyName; return n; }); }} className={`${inputClass} ${clientErrors.companyName ? "border-destructive" : ""}`} />
                      {clientErrors.companyName && <p className="text-xs text-destructive mt-1">{clientErrors.companyName}</p>}
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica / nr domu</span>
                      <Input value={address} onChange={e => setAddress(e.target.value)} className={inputClass} />
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</span>
                        <Input value={postalCode} onChange={e => setPostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</span>
                        <Input value={city} onChange={e => setCity(e.target.value)} className={inputClass} />
                      </label>
                    </div>
                    <div className="border-t border-border pt-3">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">Przedstawiciel firmy</div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Imię</span>
                        <Input value={repFirstName} onChange={e => setRepFirstName(e.target.value)} className={inputClass} />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwisko</span>
                        <Input value={repLastName} onChange={e => setRepLastName(e.target.value)} className={inputClass} />
                      </label>
                    </div>

                    {/* Phones – company representative */}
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
                        <label className="flex-1 block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Telefon</span>
                          <Input value={p.phone} onChange={e => { const n = [...phones]; n[i].phone = e.target.value; setPhones(n); setClientErrors(prev => { const ne = { ...prev }; delete ne[`phone_${i}`]; return ne; }); }} className={`${inputClass} ${clientErrors[`phone_${i}`] ? "border-destructive" : ""}`} />
                          {clientErrors[`phone_${i}`] && <p className="text-xs text-destructive mt-1">{clientErrors[`phone_${i}`]}</p>}
                        </label>
                        {phones.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setPhones(phones.filter((_, j) => j !== i))}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {phones.length < 5 && (
                      <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1 h-7 px-2" onClick={() => setPhones([...phones, { label: "Komórkowy", phone: "" }])}>
                        <Plus className="h-3 w-3" /> Dodaj kolejny telefon
                      </Button>
                    )}

                    {/* Emails – company representative */}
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
                        <label className="flex-1 block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Email</span>
                          <Input type="email" value={em.email} onChange={e => { const n = [...emails]; n[i].email = e.target.value; setEmails(n); setClientErrors(prev => { const ne = { ...prev }; delete ne[`email_${i}`]; return ne; }); }} className={`${inputClass} ${clientErrors[`email_${i}`] ? "border-destructive" : ""}`} />
                          {clientErrors[`email_${i}`] && <p className="text-xs text-destructive mt-1">{clientErrors[`email_${i}`]}</p>}
                        </label>
                        {emails.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setEmails(emails.filter((_, j) => j !== i))}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {emails.length < 5 && (
                      <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1 h-7 px-2" onClick={() => setEmails([...emails, { label: "Prywatny", email: "" }])}>
                        <Plus className="h-3 w-3" /> Dodaj kolejny e-mail
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Imię *</span>
                        <Input value={firstName} onChange={e => { setFirstName(e.target.value); setClientErrors(prev => { const n = { ...prev }; delete n.firstName; return n; }); }} className={`${inputClass} ${clientErrors.firstName ? "border-destructive" : ""}`} />
                        {clientErrors.firstName && <p className="text-xs text-destructive mt-1">{clientErrors.firstName}</p>}
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwisko</span>
                        <Input value={lastName} onChange={e => setLastName(e.target.value)} className={inputClass} />
                      </label>
                    </div>

                    {/* Phones – right after name */}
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
                        <label className="flex-1 block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Telefon</span>
                          <Input value={p.phone} onChange={e => { const n = [...phones]; n[i].phone = e.target.value; setPhones(n); setClientErrors(prev => { const ne = { ...prev }; delete ne[`phone_${i}`]; return ne; }); }} className={`${inputClass} ${clientErrors[`phone_${i}`] ? "border-destructive" : ""}`} />
                          {clientErrors[`phone_${i}`] && <p className="text-xs text-destructive mt-1">{clientErrors[`phone_${i}`]}</p>}
                        </label>
                        {phones.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setPhones(phones.filter((_, j) => j !== i))}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {phones.length < 5 && (
                      <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1 h-7 px-2" onClick={() => setPhones([...phones, { label: "Komórkowy", phone: "" }])}>
                        <Plus className="h-3 w-3" /> Dodaj kolejny telefon
                      </Button>
                    )}

                    {/* Emails – right after phones */}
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
                        <label className="flex-1 block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Email</span>
                          <Input type="email" value={em.email} onChange={e => { const n = [...emails]; n[i].email = e.target.value; setEmails(n); setClientErrors(prev => { const ne = { ...prev }; delete ne[`email_${i}`]; return ne; }); }} className={`${inputClass} ${clientErrors[`email_${i}`] ? "border-destructive" : ""}`} />
                          {clientErrors[`email_${i}`] && <p className="text-xs text-destructive mt-1">{clientErrors[`email_${i}`]}</p>}
                        </label>
                        {emails.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setEmails(emails.filter((_, j) => j !== i))}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                    {emails.length < 5 && (
                      <Button type="button" variant="ghost" size="sm" className="text-xs text-muted-foreground gap-1 h-7 px-2" onClick={() => setEmails([...emails, { label: "Prywatny", email: "" }])}>
                        <Plus className="h-3 w-3" /> Dodaj kolejny e-mail
                      </Button>
                    )}

                    {/* Address – below contact fields */}
                    <label className="block">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica / nr domu</span>
                      <Input value={address} onChange={e => setAddress(e.target.value)} className={inputClass} />
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</span>
                        <Input value={postalCode} onChange={e => setPostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</span>
                        <Input value={city} onChange={e => setCity(e.target.value)} className={inputClass} />
                      </label>
                    </div>
                  </>
                )}

                <label className="block">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notatki</span>
                  <Input value={clientNotes} onChange={e => setClientNotes(e.target.value)} className={inputClass} placeholder="..." />
                </label>

                {/* Property Type Selection */}
                <div className="border-t border-border pt-3 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <Building2 className="h-3.5 w-3.5" />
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
                      <Building2 className="h-5 w-5" />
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
                      <UserPlus className="h-5 w-5" />
                      <span>Modernizacja</span>
                      <span className="text-[10px] font-normal opacity-70">istniejący budynek</span>
                    </button>
                  </div>

                  {propertyType === "nowy_dom" && (
                    <div className="mt-1 rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-3 animate-in slide-in-from-top-2 duration-200">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                        <Building2 className="h-3 w-3" /> Adres działki budowlanej
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nr działki</span>
                          <Input value={housePlotNumber} onChange={e => setHousePlotNumber(e.target.value)} className={inputClass} placeholder="np. 123/4" />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Obręb / miejscowość</span>
                          <Input value={houseDistrict} onChange={e => setHouseDistrict(e.target.value)} className={inputClass} placeholder="np. Kowalew" />
                        </label>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</span>
                          <Input value={housePostalCode} onChange={e => setHousePostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                        </label>
                        <label className="block">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto / Gmina</span>
                          <Input value={houseCity} onChange={e => setHouseCity(e.target.value)} className={inputClass} />
                        </label>
                      </div>
                    </div>
                  )}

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
                          <label className="block">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica i nr domu</span>
                            <Input value={houseAddress} onChange={e => setHouseAddress(e.target.value)} className={inputClass} placeholder="np. ul. Słoneczna 12" />
                          </label>
                          <div className="grid grid-cols-2 gap-3">
                            <label className="block">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</span>
                              <Input value={housePostalCode} onChange={e => setHousePostalCode(e.target.value)} className={inputClass} placeholder="00-000" />
                            </label>
                            <label className="block">
                              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</span>
                              <Input value={houseCity} onChange={e => setHouseCity(e.target.value)} className={inputClass} />
                            </label>
                          </div>
                        </div>
                      )}
                      {!modernizacjaDifferentAddress && (
                        <p className="text-[11px] text-muted-foreground">Zostanie użyty adres podany w danych kontaktu.</p>
                      )}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="existing" className="space-y-3 mt-3">
                <Input placeholder="Szukaj klienta..." value={search} onChange={e => setSearch(e.target.value)} />
                <div className="max-h-[250px] overflow-y-auto space-y-1 border rounded-lg p-2">
                  {filteredClients.map(c => (
                    <button key={c.id} onClick={() => setSelectedClientId(c.id)} className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${selectedClientId === c.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                      {c.name}
                      <span className="ml-2 text-xs opacity-70">{c.client_type === "company" ? "Firma" : "Prywatny"}</span>
                    </button>
                  ))}
                  {filteredClients.length === 0 && <p className="text-center text-xs text-muted-foreground py-4">Brak wyników</p>}
                </div>
              </TabsContent>
            </Tabs>
            <Button onClick={handleNextFromClient} className="w-full gap-2">Dalej <ArrowRight className="h-4 w-4" /></Button>
          </div>
        )}

        {/* ============ STEP 2: DEAL ============ */}
        {step === "deal" && (
          <div className="space-y-3">
            <Button variant="ghost" size="sm" onClick={() => setStep("client")} className="gap-1 -mt-2">
              <ArrowLeft className="h-3.5 w-3.5" /> Wróć do klienta
            </Button>
            {isFieldVisible(wizardConfig, "deal", "dealTitle") && (
              <div className="space-y-1">
                <Label className="text-xs">Tytuł transakcji {isFieldRequired(wizardConfig, "deal", "dealTitle") && "*"}</Label>
                <Input value={dealTitle} onChange={e => setDealTitle(e.target.value)} />
                {getFieldHint(wizardConfig, "deal", "dealTitle") && <p className="text-[10px] text-muted-foreground">{getFieldHint(wizardConfig, "deal", "dealTitle")}</p>}
              </div>
            )}
            {isFieldVisible(wizardConfig, "deal", "scopeTypes") && (
              <div className="space-y-1">
                <Label className="text-xs">Typ zakresu {isFieldRequired(wizardConfig, "deal", "scopeTypes") && <span className="text-destructive">*</span>}</Label>
                <div className={scopeTypeError ? "ring-2 ring-destructive rounded-md" : ""}>
                  <GroupedScopeTypePicker
                    scopeTypeDefs={scopeTypeDefs}
                    selectedScopeTypes={selectedScopeTypes}
                    onToggle={toggleScopeType}
                  />
                </div>
                {scopeTypeError && (
                  <p className="text-xs text-destructive">Wybierz co najmniej jeden typ zakresu</p>
                )}
              </div>
            )}

            {/* === PAYMENT TYPE SELECTION === */}
            {isFieldVisible(wizardConfig, "deal", "paymentType") && (
              <div className="space-y-2">
                <Label className="text-xs">Typ finansowania</Label>
                <div className="flex flex-wrap gap-4 p-2 border rounded-lg">
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                    <input type="radio" name="payment_main" checked={hasPaymentType("gotowka")} onChange={() => togglePaymentType("gotowka")} className="accent-primary" />
                    <span className="flex items-center gap-1"><Banknote className="h-3.5 w-3.5 text-green-600" /> Gotówka</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                    <input type="radio" name="payment_main" checked={hasPaymentType("dotacja")} onChange={() => togglePaymentType("dotacja")} className="accent-primary" />
                    <span className="flex items-center gap-1"><FileCheck className="h-3.5 w-3.5 text-blue-600" /> Dotacja</span>
                  </label>
                </div>

                {/* Sub-options for Dotacja — Rodzaj dotacji */}
                {hasPaymentType("dotacja") && (
                  <div className="ml-4 space-y-1 p-2 border-l-2 border-blue-300 bg-blue-50/50 dark:bg-blue-950/20 rounded-r-lg">
                    <div className="text-[11px] font-semibold text-muted-foreground mb-1">Rodzaj dotacji:</div>
                    <div className="flex gap-3">
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                        <input type="radio" name="dotacja_sub" checked={getPaymentSubtype("dotacja") === "pit"} onChange={() => setPaymentSubtype("dotacja", "pit")} className="accent-primary" />
                        PIT
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                        <input type="radio" name="dotacja_sub" checked={getPaymentSubtype("dotacja") === "prefinansowanie"} onChange={() => setPaymentSubtype("dotacja", "prefinansowanie")} className="accent-primary" />
                        Prefinansowanie
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isFieldVisible(wizardConfig, "deal", "source") && (
              <div className="space-y-1">
                <Label className="text-xs">Pozyskany z</Label>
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
            )}
            {isFieldVisible(wizardConfig, "deal", "dealNotes") && (
              <div className="space-y-1">
                <Label className="text-xs">Notatki</Label>
                <Textarea value={dealNotes} onChange={e => setDealNotes(e.target.value)} rows={2} />
              </div>
            )}
            <div className="text-xs text-muted-foreground">
              Data zapytania: {new Date().toLocaleDateString("pl-PL")} (automatyczna)
            </div>
            <Button onClick={handleNextFromDeal} className="w-full gap-2" disabled={!dealTitle.trim()}>
              Dalej <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* ============ STEP 3: TECHNICAL ============ */}
        {step === "technical" && (
          <div className="space-y-3">
            <Button variant="ghost" size="sm" onClick={() => setStep("deal")} className="gap-1 -mt-2">
              <ArrowLeft className="h-3.5 w-3.5" /> Wróć
            </Button>
            {hasDotacja && (
              <div className="flex items-center gap-2 rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2">
                <FileCheck className="h-4 w-4 text-destructive shrink-0" />
                <p className="text-xs text-destructive font-medium">
                  Audyt jest <strong>obowiązkowy</strong> przy transakcji z Dotacją. Uzupełnij wymagane pola (*), aby przejść dalej.
                </p>
              </div>
            )}
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileCheck className="h-4 w-4 text-primary" /> Formularze audytów
            </div>

            {/* Audit template fields */}
            {hasDotacja && selectedAuditTemplateIds.length === 0 && (
              <div className="text-sm text-muted-foreground py-3 text-center border border-dashed rounded-lg">
                Brak aktywnych szablonów audytów. Dodaj szablony w Ustawieniach → Szablony audytów.
              </div>
            )}
            {selectedAuditTemplateIds.map(templateId => {
                  const template = auditTemplates.find((t: any) => t.id === templateId);
                  if (!template) return null;
                  const fields: any[] = Array.isArray(template.fields) ? template.fields : [];
                  if (fields.length === 0) return null;

                  const updateVal = (fieldId: string, value: any) => {
                    setAuditFieldValues(prev => ({
                      ...prev,
                      [templateId]: { ...(prev[templateId] ?? {}), [fieldId]: value },
                    }));
                  };
                  const getVal = (fieldId: string) => auditFieldValues[templateId]?.[fieldId];

                  return (
                    <div key={templateId} className="space-y-2">
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{template.name}</div>
                      <div className="grid grid-cols-2 gap-3">
                        {fields.map((field: any) => (
                          <div key={field.id} className={`space-y-1 ${field.type === "textarea" || field.type === "checklist" || field.type === "date_range" ? "col-span-2" : ""}`}>
                            <Label className="text-xs">
                              {field.label}
                              {field.required && <span className="text-destructive ml-0.5">*</span>}
                            </Label>
                            {field.type === "text" && (
                              <Input value={getVal(field.id) ?? ""} onChange={e => updateVal(field.id, e.target.value)} placeholder={field.label} />
                            )}
                            {field.type === "number" && (
                              <Input type="number" value={getVal(field.id) ?? ""} onChange={e => updateVal(field.id, e.target.value)} />
                            )}
                            {field.type === "date" && (
                              <Input type="date" value={getVal(field.id) ?? ""} onChange={e => updateVal(field.id, e.target.value)} />
                            )}
                            {field.type === "date_range" && (
                              <div className="flex gap-2 items-center">
                                <Input type="date" value={getVal(field.id)?.from ?? ""} onChange={e => updateVal(field.id, { ...(getVal(field.id) ?? {}), from: e.target.value })} />
                                <span className="text-xs text-muted-foreground">—</span>
                                <Input type="date" value={getVal(field.id)?.to ?? ""} onChange={e => updateVal(field.id, { ...(getVal(field.id) ?? {}), to: e.target.value })} />
                              </div>
                            )}
                            {field.type === "select" && (
                              <Select value={getVal(field.id) ?? ""} onValueChange={v => updateVal(field.id, v)}>
                                <SelectTrigger><SelectValue placeholder="Wybierz..." /></SelectTrigger>
                                <SelectContent>
                                  {(field.options ?? []).map((opt: string) => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            )}
                            {field.type === "checklist" && (
                              <div className="flex flex-wrap gap-2 p-2 border rounded-lg min-h-[36px]">
                                {(field.options ?? []).map((opt: string) => (
                                  <label key={opt} className="flex items-center gap-1.5 cursor-pointer text-xs">
                                    <Checkbox
                                      checked={((getVal(field.id) ?? []) as string[]).includes(opt)}
                                      onCheckedChange={() => {
                                        const cur: string[] = getVal(field.id) ?? [];
                                        updateVal(field.id, cur.includes(opt) ? cur.filter((v: string) => v !== opt) : [...cur, opt]);
                                      }}
                                    />
                                    {opt}
                                  </label>
                                ))}
                              </div>
                            )}
                            {field.type === "checkbox" && (
                              <div className="flex items-center gap-2">
                                <Checkbox checked={!!getVal(field.id)} onCheckedChange={v => updateVal(field.id, !!v)} />
                                <span className="text-sm">{getVal(field.id) ? "Tak" : "Nie"}</span>
                              </div>
                            )}
                            {field.type === "textarea" && (
                              <Textarea value={getVal(field.id) ?? ""} onChange={e => updateVal(field.id, e.target.value)} rows={2} />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
            })}


            {wantPrefinancing && (
              <div className="border-t border-border pt-3 mt-2">
                <div className="text-sm font-medium mb-2">💰 Dane prefinansowania</div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Program</Label>
                    <Select value={programName} onValueChange={setProgramName}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Czyste Powietrze">Czyste Powietrze</SelectItem>
                        <SelectItem value="Mój Prąd">Mój Prąd</SelectItem>
                        <SelectItem value="Stop Smog">Stop Smog</SelectItem>
                        <SelectItem value="Inne">Inne</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Kwota wnioskowana (PLN)</Label>
                    <Input type="number" value={requestedAmount} onChange={e => setRequestedAmount(e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            <Button onClick={handleNextFromTechnical} className="w-full gap-2">
              Dalej <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* ============ STEP 4: TASK ============ */}
        {step === "task" && (
          <div className="space-y-3">
            <Button variant="ghost" size="sm" onClick={() => setStep(hasTechnicalStep ? "technical" : "deal")} className="gap-1 -mt-2">
              <ArrowLeft className="h-3.5 w-3.5" /> Wróć
            </Button>

            {/* Activity type tiles */}
            {isFieldVisible(wizardConfig, "task", "activityType") && (
              <div className="space-y-1">
                <Label className="text-xs">Typ działania {isFieldRequired(wizardConfig, "task", "activityType") && <span className="text-destructive">*</span>}</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(["call", "meeting", "email", "task"] as const).map(key => {
                    const cfg = getActivityCfg(key);
                    const Icon = cfg.icon;
                    const isSelected = firstTaskType === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleTaskTypeChange(key)}
                        className={cn(
                          "flex items-center gap-2 px-3 py-2 rounded-md border text-sm transition-colors",
                          isSelected
                            ? "border-primary bg-primary/10 font-medium"
                            : "border-border hover:bg-muted/50"
                        )}
                      >
                        <Icon className={`h-4 w-4 ${cfg.color}`} />
                        <span>{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
                {getFieldHint(wizardConfig, "task", "activityType") && <p className="text-[10px] text-muted-foreground">{getFieldHint(wizardConfig, "task", "activityType")}</p>}
              </div>
            )}

            {/* Goal picker for call/email/meeting */}
            {showGoalPicker && filteredGoals.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1"><Target className="h-3 w-3" /> Cel</Label>
                <Select value={selectedGoalId} onValueChange={v => setSelectedGoalId(v)}>
                  <SelectTrigger><SelectValue placeholder="Wybierz cel..." /></SelectTrigger>
                  <SelectContent>
                    {filteredGoals.map(g => (
                      <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>
                    ))}
                    <SelectItem value="__other__">Inne...</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Date & time */}
            {isFieldVisible(wizardConfig, "task", "dueDate") && (
              <div className="flex gap-2">
                <div className="space-y-1 flex-1">
                  <Label className="text-xs">Data</Label>
                  <Input type="date" value={firstTaskDueDate} onChange={e => setFirstTaskDueDate(e.target.value)} min={new Date().toISOString().split("T")[0]} />
                </div>
                {isFieldVisible(wizardConfig, "task", "dueTime") && (
                  <div className="space-y-1 w-24">
                    <Label className="text-xs">Godzina</Label>
                    <Input type="time" value={firstTaskDueTime} onChange={e => setFirstTaskDueTime(e.target.value)} />
                  </div>
                )}
              </div>
            )}

            {/* Priority - synced with unified config */}
            {isFieldVisible(wizardConfig, "task", "priority") && (
              <div className="space-y-1">
                <Label className="text-xs">Priorytet</Label>
                <Select value={firstTaskPriority} onValueChange={setFirstTaskPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {UNIFIED_PRIORITY_OPTIONS.map(p => (
                      <SelectItem key={p.value} value={p.value}>
                        <span className="flex items-center gap-1.5">
                          <span className={cn("h-2 w-2 rounded-full", p.dotClass)} />
                          {p.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Assignee - group or user */}
            {isFieldVisible(wizardConfig, "task", "assignees") && (
              <div className="space-y-1">
                <Label className="text-xs">Przypisz do</Label>
                <div className="flex gap-1">
                  <Button type="button" variant={assigneeMode === "group" ? "default" : "outline"} size="sm" className="gap-1 text-xs h-7" onClick={() => setAssigneeMode("group")}>
                    <Users className="h-3 w-3" /> Grupa
                  </Button>
                  <Button type="button" variant={assigneeMode === "user" ? "default" : "outline"} size="sm" className="gap-1 text-xs h-7" onClick={() => setAssigneeMode("user")}>
                    <User className="h-3 w-3" /> Użytkownik
                  </Button>
                </div>

                {assigneeMode === "group" ? (
                  <Select value={selectedGroupId ?? "none"} onValueChange={v => setSelectedGroupId(v === "none" ? null : v)}>
                    <SelectTrigger><SelectValue placeholder="Wybierz grupę..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Bez grupy</SelectItem>
                      {userGroups.map(g => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Select
                    value={firstTaskAssignees[0] || (user?.id ?? "")}
                    onValueChange={v => setFirstTaskAssignees([v])}
                  >
                    <SelectTrigger><SelectValue placeholder="Wybierz osobę" /></SelectTrigger>
                    <SelectContent>
                      {allProfiles.map(p => (
                        <SelectItem key={p.user_id} value={p.user_id}>
                          {p.full_name || "Bez nazwy"} {p.user_id === user?.id ? "(ja)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {getFieldHint(wizardConfig, "task", "assignees") && <p className="text-[10px] text-muted-foreground">{getFieldHint(wizardConfig, "task", "assignees")}</p>}
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={async () => {
                if (!createdDealId) return;
                await logTimelineEvent({
                  eventType: "deal_created",
                  title: "Utworzono transakcję bez pierwszego działania",
                  clientId: selectedClientId,
                  dealId: createdDealId,
                  entityType: "deal",
                  entityId: createdDealId,
                  userId: user?.id,
                });
                toast({ title: "Transakcja dodana (bez działania)" });
                onOpenChange(false);
                onCreated();
              }}>
                Pomiń
              </Button>
              <Button onClick={handleFinish} className="flex-1">
                Utwórz transakcję
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Helper to render payment type badges (exported for use in Pipeline cards)
export function PaymentTypeBadges({ paymentType }: { paymentType: any[] | null }) {
  if (!paymentType || !Array.isArray(paymentType) || paymentType.length === 0) return null;
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {paymentType.map((pt: any, idx: number) => {
        const typeLabel = PAYMENT_TYPE_LABELS[pt.type] ?? pt.type;
        const subLabel = pt.subtype ? PAYMENT_SUBTYPE_LABELS[pt.subtype] ?? pt.subtype : null;
        const isGotowka = pt.type === "gotowka";
        return (
          <Badge
            key={idx}
            variant="outline"
            className={`text-[9px] px-1.5 py-0 leading-tight ${isGotowka ? "border-green-500 text-green-700 dark:text-green-400" : "border-blue-500 text-blue-700 dark:text-blue-400"}`}
          >
            {isGotowka ? "💵" : "📋"} {typeLabel}{subLabel ? ` · ${subLabel}` : ""}
          </Badge>
        );
      })}
    </div>
  );
}
