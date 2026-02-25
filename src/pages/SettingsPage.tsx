import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, ClipboardList, Layers, FileText, Tag, AlertTriangle, Clock, CheckSquare, Folder, BookOpen, ShoppingCart, MessageSquare, Zap, ClipboardCheck, Target } from "lucide-react";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { Badge } from "@/components/ui/badge";
import RolesManagement from "@/components/settings/RolesManagement";
import AuditTemplatesManagement from "@/components/settings/AuditTemplatesManagement";
import TaskTypesManagement from "@/components/settings/TaskTypesManagement";
import PipelineStagesManagement from "@/components/settings/PipelineStagesManagement";
import ScopeTypesManagement from "@/components/settings/ScopeTypesManagement";
import LostReasonsManagement from "@/components/settings/LostReasonsManagement";
import DeferredReasonsManagement from "@/components/settings/DeferredReasonsManagement";
import CustomFieldsManagement from "@/components/settings/CustomFieldsManagement";
import FileCategoriesManagement from "@/components/settings/FileCategoriesManagement";
import ActivityDictionariesManagement from "@/components/settings/ActivityDictionariesManagement";
import DealWizardConfigManagement from "@/components/settings/DealWizardConfigManagement";
import ReactionDictionariesManagement from "@/components/settings/ReactionDictionariesManagement";
import StageAutomationsManagement from "@/components/settings/StageAutomationsManagement";
import ChecklistTemplatesManagement from "@/components/settings/ChecklistTemplatesManagement";
import ActivityGoalsManagement from "@/components/settings/ActivityGoalsManagement";
import RealizationAutoTasksManagement from "@/components/settings/RealizationAutoTasksManagement";

export default function SettingsPage() {
  const { isAdmin, loading } = useIsAdmin();
  const readOnly = !isAdmin;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Ustawienia</h1>
        {!loading && readOnly && (
          <Badge variant="secondary" className="gap-1 text-xs">
            <Shield className="h-3 w-3" /> Tryb podglądu
          </Badge>
        )}
      </div>
      {!loading && readOnly && (
        <p className="text-sm text-muted-foreground">Nie masz uprawnień administratora. Poniższe konfiguracje widoczne są w trybie tylko do odczytu.</p>
      )}

      <Tabs defaultValue="pipeline">
        <TabsList className="flex-wrap">
          <TabsTrigger value="pipeline" className="gap-1 text-xs"><Layers className="h-3.5 w-3.5" /> Lejek i etapy</TabsTrigger>
          {!loading && !readOnly && (
            <TabsTrigger value="wizard" className="gap-1 text-xs"><ShoppingCart className="h-3.5 w-3.5" /> Kreator transakcji</TabsTrigger>
          )}
          {!loading && !readOnly && (
            <TabsTrigger value="stage_automations" className="gap-1 text-xs"><Zap className="h-3.5 w-3.5" /> Automaty etapów</TabsTrigger>
          )}
          {!loading && !readOnly && (
            <TabsTrigger value="realization_auto" className="gap-1 text-xs"><CheckSquare className="h-3.5 w-3.5" /> Realizacja → Automaty</TabsTrigger>
          )}
          <TabsTrigger value="task_types" className="gap-1 text-xs"><CheckSquare className="h-3.5 w-3.5" /> Typy działań i Checklisty</TabsTrigger>
          <TabsTrigger value="activity_dicts" className="gap-1 text-xs"><BookOpen className="h-3.5 w-3.5" /> Słowniki działań</TabsTrigger>
          <TabsTrigger value="activity_goals" className="gap-1 text-xs"><Target className="h-3.5 w-3.5" /> Cele działań</TabsTrigger>
          {!loading && !readOnly && (
            <TabsTrigger value="reaction_dicts" className="gap-1 text-xs"><MessageSquare className="h-3.5 w-3.5" /> Słowniki reakcji</TabsTrigger>
          )}
          <TabsTrigger value="scope_types" className="gap-1 text-xs"><Tag className="h-3.5 w-3.5" /> Typy zakresu</TabsTrigger>
          <TabsTrigger value="lost_reasons" className="gap-1 text-xs"><AlertTriangle className="h-3.5 w-3.5" /> Przegrane</TabsTrigger>
          <TabsTrigger value="deferred_reasons" className="gap-1 text-xs"><Clock className="h-3.5 w-3.5" /> Na później</TabsTrigger>
          <TabsTrigger value="file_categories" className="gap-1 text-xs"><Folder className="h-3.5 w-3.5" /> Kategorie plików</TabsTrigger>
          <TabsTrigger value="fields" className="gap-1 text-xs"><FileText className="h-3.5 w-3.5" /> Pola transakcji</TabsTrigger>
          <TabsTrigger value="audit_templates" className="gap-1 text-xs"><ClipboardList className="h-3.5 w-3.5" /> Szablony audytów</TabsTrigger>
          <TabsTrigger value="roles" className="gap-1 text-xs"><Shield className="h-3.5 w-3.5" /> Role i dostęp</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="mt-4">
          <PipelineStagesManagement readOnly={readOnly} />
        </TabsContent>

        {!loading && !readOnly && (
          <TabsContent value="wizard" className="mt-4">
            <DealWizardConfigManagement />
          </TabsContent>
        )}

        {!loading && !readOnly && (
          <TabsContent value="stage_automations" className="mt-4">
            <StageAutomationsManagement />
          </TabsContent>
        )}

        {!loading && !readOnly && (
          <TabsContent value="realization_auto" className="mt-4">
            <RealizationAutoTasksManagement />
          </TabsContent>
        )}

        <TabsContent value="task_types" className="mt-4">
          <TaskTypesManagement readOnly={readOnly} />
        </TabsContent>

        {/* Checklisty are now merged into task_types tab */}

        <TabsContent value="activity_dicts" className="mt-4">
          <ActivityDictionariesManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="activity_goals" className="mt-4">
          <ActivityGoalsManagement readOnly={readOnly} />
        </TabsContent>

        {!loading && !readOnly && (
          <TabsContent value="reaction_dicts" className="mt-4">
            <ReactionDictionariesManagement />
          </TabsContent>
        )}

        <TabsContent value="scope_types" className="mt-4">
          <ScopeTypesManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="lost_reasons" className="mt-4">
          <LostReasonsManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="deferred_reasons" className="mt-4">
          <DeferredReasonsManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="file_categories" className="mt-4">
          <FileCategoriesManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="fields" className="mt-4">
          <CustomFieldsManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="audit_templates" className="mt-4">
          <AuditTemplatesManagement />
        </TabsContent>

        <TabsContent value="roles" className="mt-4">
          <RolesManagement readOnly={readOnly} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
