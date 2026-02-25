import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface RolePermission {
  id: string;
  role: string;
  module: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  admin: "CEO / Administrator",
  handlowiec: "Handlowiec",
  office_sales: "Biuro",
  technician: "Technik",
  ekipa_montazowa: "Montaż",
  service_coordinator: "Serwis",
  telefonistka: "Telefonistka",
  specjalista_dotacji: "Specjalista dotacji",
  umowy_faktury: "Umowy / Faktury",
  koordynator_zamowien: "Koordynator zamówień",
  project_manager: "Kierownik projektu",
};

const MODULE_LABELS: Record<string, string> = {
  pipeline: "Sprzedaż",
  clients: "Klienci",
  offers: "Oferty",
  products: "Produkty",
  projects: "Projekty",
  service: "Serwis",
  activities: "Działania",
  reports: "Raporty",
  calendar: "Kalendarz",
  settings: "Ustawienia",
};

const ALL_ROLES = Object.keys(ROLE_LABELS);

interface Props {
  readOnly?: boolean;
}

export default function RolePermissionsManagement({ readOnly }: Props) {
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [selectedRole, setSelectedRole] = useState("admin");

  useEffect(() => { loadPermissions(); }, []);

  const loadPermissions = async () => {
    const { data } = await supabase.from("role_permissions").select("*").order("module");
    setPermissions((data as any) ?? []);
  };

  const handleTogglePermission = async (
    role: string,
    module: string,
    field: "can_view" | "can_create" | "can_edit" | "can_delete",
    value: boolean
  ) => {
    if (readOnly) return;
    const existing = permissions.find((p) => p.role === role && p.module === module);
    if (existing) {
      await supabase.from("role_permissions").update({ [field]: value }).eq("id", existing.id);
    } else {
      await supabase.from("role_permissions").insert({
        role: role as any,
        module,
        [field]: value,
      } as any);
    }
    loadPermissions();
  };

  const rolePerms = permissions.filter((p) => p.role === selectedRole);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-lg font-semibold">Konfiguracja uprawnień</h2>
        <Select value={selectedRole} onValueChange={setSelectedRole}>
          <SelectTrigger className="w-[220px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ALL_ROLES.map((r) => (
              <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <p className="text-sm text-muted-foreground">
        Zarządzaj dostępem roli <strong>{ROLE_LABELS[selectedRole]}</strong> do poszczególnych modułów.
      </p>

      <div className="rounded-lg border border-border overflow-hidden">
        <div className="grid grid-cols-5 gap-0 bg-muted/50 text-xs font-medium text-muted-foreground">
          <div className="p-3">Moduł</div>
          <div className="p-3 text-center">Podgląd</div>
          <div className="p-3 text-center">Tworzenie</div>
          <div className="p-3 text-center">Edycja</div>
          <div className="p-3 text-center">Usuwanie</div>
        </div>
        {Object.entries(MODULE_LABELS).map(([mod, label]) => {
          const perm = rolePerms.find((p) => p.module === mod);
          return (
            <div key={mod} className="grid grid-cols-5 gap-0 border-t border-border items-center">
              <div className="p-3 text-sm font-medium">{label}</div>
              {(["can_view", "can_create", "can_edit", "can_delete"] as const).map(field => (
                <div key={field} className="p-3 flex justify-center">
                  <Switch
                    checked={perm?.[field] ?? false}
                    disabled={readOnly}
                    onCheckedChange={(v) => handleTogglePermission(selectedRole, mod, field, v)}
                  />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
