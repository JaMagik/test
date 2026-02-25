import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Shield, Layers } from "lucide-react";
import UsersManagement from "./roles/UsersManagement";
import RolePermissionsManagement from "./roles/RolePermissionsManagement";
import UserGroupsManagement from "./UserGroupsManagement";

interface Props {
  readOnly?: boolean;
}

export default function RolesManagement({ readOnly }: Props) {
  return (
    <div className="space-y-4">
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users" className="gap-1.5">
            <Users className="h-3.5 w-3.5" /> Użytkownicy
          </TabsTrigger>
          <TabsTrigger value="permissions" className="gap-1.5">
            <Shield className="h-3.5 w-3.5" /> Role (uprawnienia)
          </TabsTrigger>
          <TabsTrigger value="groups" className="gap-1.5">
            <Layers className="h-3.5 w-3.5" /> Grupy (kolejki)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          <UsersManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="permissions" className="mt-4">
          <RolePermissionsManagement readOnly={readOnly} />
        </TabsContent>

        <TabsContent value="groups" className="mt-4">
          <UserGroupsManagement readOnly={readOnly} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
