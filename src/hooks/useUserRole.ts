import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useUserRole() {
  const { user } = useAuth();
  const [roles, setRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setRoles([]); setLoading(false); return; }
    supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .then(({ data }) => {
        setRoles((data ?? []).map((r: any) => r.role));
        setLoading(false);
      });
  }, [user]);

  const hasRole = (...check: string[]) => check.some(r => roles.includes(r));
  const isAdmin = roles.includes("admin");
  const isManager = roles.includes("project_manager");
  const isOffice = roles.includes("office");
  const canAccessRestrictedStages = isAdmin || isManager;

  return { roles, loading, hasRole, isAdmin, isManager, isOffice, canAccessRestrictedStages };
}
