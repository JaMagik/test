import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface WizardFieldConfig {
  key: string;
  label: string;
  visible: boolean;
  required: boolean;
  hint: string;
}

export interface WizardStepConfig {
  enabled: boolean;
  label: string;
  fields: WizardFieldConfig[];
  options?: Record<string, any>;
}

export interface WizardConfig {
  steps: {
    client: WizardStepConfig;
    deal: WizardStepConfig;
    technical: WizardStepConfig;
    task: WizardStepConfig;
  };
}

const DEFAULT_CONFIG: WizardConfig = {
  steps: {
    client: {
      enabled: true, label: "Klient", fields: [
        { key: "firstName", label: "Imię", visible: true, required: true, hint: "" },
        { key: "lastName", label: "Nazwisko", visible: true, required: false, hint: "" },
        { key: "address", label: "Ulica / nr domu", visible: true, required: false, hint: "" },
        { key: "postalCode", label: "Kod pocztowy", visible: true, required: false, hint: "" },
        { key: "city", label: "Miasto", visible: true, required: false, hint: "" },
        { key: "phone", label: "Telefon", visible: true, required: false, hint: "" },
        { key: "email", label: "Email", visible: true, required: false, hint: "" },
        { key: "notes", label: "Notatki", visible: true, required: false, hint: "" },
      ],
      options: { showNewClient: true, showExisting: true },
    },
    deal: {
      enabled: true, label: "Dane transakcji", fields: [
        { key: "dealTitle", label: "Tytuł transakcji", visible: true, required: true, hint: "Auto z nazwy klienta" },
        { key: "scopeTypes", label: "Typ zakresu", visible: true, required: true, hint: "" },
        { key: "paymentType", label: "Typ finansowania", visible: true, required: false, hint: "" },
        { key: "investmentType", label: "Rodzaj inwestycji (Gotówka)", visible: true, required: false, hint: "" },
        { key: "source", label: "Pozyskany z", visible: true, required: false, hint: "" },
        { key: "dealNotes", label: "Notatki", visible: true, required: false, hint: "" },
      ],
    },
    technical: {
      enabled: true, label: "Audyt", fields: [],
      options: { showStep: true, condition: "dotacja", auditRequired: true, defaultTemplateIds: [] },
    },
    task: {
      enabled: true, label: "Pierwsze działanie", fields: [
        { key: "activityType", label: "Typ działania", visible: true, required: true, hint: "" },
        { key: "dueDate", label: "Termin", visible: true, required: true, hint: "" },
        { key: "dueTime", label: "Godzina", visible: true, required: false, hint: "" },
        { key: "priority", label: "Priorytet", visible: true, required: false, hint: "" },
        { key: "assignees", label: "Przypisanie", visible: true, required: false, hint: "" },
        { key: "ccUsers", label: "Dodatkowe osoby (CC)", visible: true, required: false, hint: "CC nie zmienia głównego wykonawcy" },
      ],
      options: { defaultActivityType: "call", defaultGroupName: "Handlowcy", defaultGroupId: null },
    },
  },
};

export function useWizardConfig() {
  const [config, setConfig] = useState<WizardConfig>(DEFAULT_CONFIG);
  const [configId, setConfigId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("deal_wizard_config").select("*").limit(1).maybeSingle();
    if (data) {
      setConfigId(data.id);
      try {
        const parsed = typeof data.config === "string" ? JSON.parse(data.config) : data.config;
        // Merge with defaults to ensure all keys exist
        setConfig({
          steps: {
            client: { ...DEFAULT_CONFIG.steps.client, ...parsed?.steps?.client },
            deal: { ...DEFAULT_CONFIG.steps.deal, ...parsed?.steps?.deal },
            technical: { ...DEFAULT_CONFIG.steps.technical, ...parsed?.steps?.technical },
            task: { ...DEFAULT_CONFIG.steps.task, ...parsed?.steps?.task },
          },
        });
      } catch {
        setConfig(DEFAULT_CONFIG);
      }
    }
    setLoading(false);
  };

  const save = async (newConfig: WizardConfig) => {
    if (configId) {
      await supabase.from("deal_wizard_config").update({ config: newConfig as any, updated_at: new Date().toISOString() }).eq("id", configId);
    } else {
      const { data } = await supabase.from("deal_wizard_config").insert({ config: newConfig as any }).select("id").single();
      if (data) setConfigId(data.id);
    }
    setConfig(newConfig);
  };

  useEffect(() => { load(); }, []);

  return { config, loading, save, reload: load };
}

export function isFieldVisible(config: WizardConfig, step: keyof WizardConfig["steps"], fieldKey: string): boolean {
  const stepConfig = config.steps[step];
  if (!stepConfig) return true;
  const field = stepConfig.fields.find(f => f.key === fieldKey);
  return field ? field.visible : true;
}

export function isFieldRequired(config: WizardConfig, step: keyof WizardConfig["steps"], fieldKey: string): boolean {
  const stepConfig = config.steps[step];
  if (!stepConfig) return false;
  const field = stepConfig.fields.find(f => f.key === fieldKey);
  return field ? field.required : false;
}

export function getFieldHint(config: WizardConfig, step: keyof WizardConfig["steps"], fieldKey: string): string {
  const stepConfig = config.steps[step];
  if (!stepConfig) return "";
  const field = stepConfig.fields.find(f => f.key === fieldKey);
  return field?.hint ?? "";
}
