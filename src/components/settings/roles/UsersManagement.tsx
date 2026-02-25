import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, UserPlus, Plus, Users } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface UserWithRole {
  user_id: string;
  full_name: string;
  roles: string[];
  groupIds: string[];
}

interface UserGroup {
  id: string;
  name: string;
  is_active: boolean;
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

const ALL_ROLES = Object.keys(ROLE_LABELS);

interface Props {
  readOnly?: boolean;
}

export default function UsersManagement({ readOnly }: Props) {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [groups, setGroups] = useState<UserGroup[]>([]);
  const [groupMembers, setGroupMembers] = useState<{ id: string; group_id: string; user_id: string }[]>([]);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignUserId, setAssignUserId] = useState("");
  const [assignRole, setAssignRole] = useState("");

  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserFullName, setNewUserFullName] = useState("");
  const [addingUser, setAddingUser] = useState(false);

  const [manageGroupsUserId, setManageGroupsUserId] = useState<string | null>(null);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    const [profilesRes, rolesRes, groupsRes, membersRes] = await Promise.all([
      supabase.from("profiles").select("user_id, full_name").order("full_name"),
      supabase.from("user_roles").select("user_id, role"),
      supabase.from("user_groups").select("*").order("sort_order"),
      supabase.from("user_group_members").select("*"),
    ]);

    const profiles = profilesRes.data ?? [];
    const roles = rolesRes.data ?? [];
    const gMembers = (membersRes.data as any[]) ?? [];
    setGroups((groupsRes.data as any[]) ?? []);
    setGroupMembers(gMembers);

    const roleMap: Record<string, string[]> = {};
    roles.forEach((r: any) => {
      if (!roleMap[r.user_id]) roleMap[r.user_id] = [];
      roleMap[r.user_id].push(r.role);
    });

    const groupMap: Record<string, string[]> = {};
    gMembers.forEach((m: any) => {
      if (!groupMap[m.user_id]) groupMap[m.user_id] = [];
      groupMap[m.user_id].push(m.group_id);
    });

    setUsers(
      profiles.map((p: any) => ({
        user_id: p.user_id,
        full_name: p.full_name || "Bez nazwy",
        roles: roleMap[p.user_id] ?? [],
        groupIds: groupMap[p.user_id] ?? [],
      }))
    );
  };

  const handleAssignRole = async () => {
    if (!assignUserId || !assignRole) return;
    const { error } = await supabase.from("user_roles").insert({
      user_id: assignUserId,
      role: assignRole as any,
    });
    if (error) {
      if (error.code === "23505") {
        toast({ title: "Użytkownik już ma tę rolę", variant: "destructive" });
      } else {
        toast({ title: "Błąd", description: error.message, variant: "destructive" });
      }
      return;
    }
    setAssignOpen(false);
    setAssignUserId("");
    setAssignRole("");
    loadAll();
    toast({ title: "Rola przypisana" });
  };

  const handleRemoveRole = async (userId: string, role: string) => {
    await supabase.from("user_roles").delete().eq("user_id", userId).eq("role", role as any);
    loadAll();
    toast({ title: "Rola usunięta" });
  };

  const handleAddUser = async () => {
    if (!newUserEmail.trim() || !newUserFullName.trim()) return;
    setAddingUser(true);
    try {
      const { data, error } = await supabase.functions.invoke("invite-user", {
        body: { email: newUserEmail.trim(), full_name: newUserFullName.trim() },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "Użytkownik dodany", description: `${newUserFullName} (${newUserEmail})` });
      setAddUserOpen(false);
      setNewUserEmail("");
      setNewUserFullName("");
      loadAll();
    } catch (err: any) {
      toast({ title: "Błąd", description: err.message, variant: "destructive" });
    } finally {
      setAddingUser(false);
    }
  };

  const handleDeleteUser = async (userId: string, fullName: string) => {
    if (userId === user?.id) {
      toast({ title: "Nie możesz usunąć siebie", variant: "destructive" });
      return;
    }
    if (!confirm(`Czy na pewno chcesz usunąć użytkownika "${fullName}"? Ta operacja jest nieodwracalna.`)) return;
    try {
      const { data, error } = await supabase.functions.invoke("invite-user", {
        body: { action: "delete", user_id: userId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "Użytkownik usunięty" });
      loadAll();
    } catch (err: any) {
      toast({ title: "Błąd", description: err.message, variant: "destructive" });
    }
  };

  const handleToggleGroup = async (userId: string, groupId: string, isMember: boolean) => {
    if (isMember) {
      const member = groupMembers.find(m => m.user_id === userId && m.group_id === groupId);
      if (member) {
        await supabase.from("user_group_members").delete().eq("id", member.id);
      }
    } else {
      await supabase.from("user_group_members").insert({ group_id: groupId, user_id: userId } as any);
    }
    loadAll();
  };

  const managedUser = users.find(u => u.user_id === manageGroupsUserId);
  const activeGroups = groups.filter(g => g.is_active);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="text-lg font-semibold">Użytkownicy i ich role</h2>
        {!readOnly && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setAddUserOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Dodaj użytkownika
            </Button>
            <Button onClick={() => setAssignOpen(true)} className="gap-1.5">
              <UserPlus className="h-4 w-4" /> Przypisz rolę
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {users.map((u) => {
          const userGroups = activeGroups.filter(g => u.groupIds.includes(g.id));
          return (
            <Card key={u.user_id} className="border-border/50">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold flex-shrink-0">
                  {u.full_name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{u.full_name}</p>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {u.roles.length === 0 && (
                      <span className="text-xs text-muted-foreground">Brak roli</span>
                    )}
                    {u.roles.map((role) => (
                      <Badge key={role} variant="secondary" className="gap-1 text-[10px] cursor-default">
                        {ROLE_LABELS[role] ?? role}
                        {!readOnly && (
                          <button onClick={() => handleRemoveRole(u.user_id, role)} className="ml-0.5 hover:text-destructive">
                            <Trash2 className="h-2.5 w-2.5" />
                          </button>
                        )}
                      </Badge>
                    ))}
                  </div>
                  {userGroups.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {userGroups.map(g => (
                        <Badge key={g.id} variant="outline" className="text-[10px]">
                          {g.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  {!readOnly && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs gap-1"
                      onClick={() => setManageGroupsUserId(u.user_id)}
                      title="Zarządzaj grupami"
                    >
                      <Users className="h-3 w-3" /> Grupy
                    </Button>
                  )}
                  {!readOnly && u.user_id !== user?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 flex-shrink-0"
                      onClick={() => handleDeleteUser(u.user_id, u.full_name)}
                      title="Usuń użytkownika"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
        {users.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">Brak użytkowników.</p>
        )}
      </div>

      {/* Manage Groups Dialog */}
      <Dialog open={!!manageGroupsUserId} onOpenChange={(open) => { if (!open) setManageGroupsUserId(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Grupy: {managedUser?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {activeGroups.map(g => {
              const isMember = managedUser?.groupIds.includes(g.id) ?? false;
              return (
                <div key={g.id} className="flex items-center gap-2 py-1.5">
                  <Checkbox
                    checked={isMember}
                    onCheckedChange={() => {
                      if (manageGroupsUserId) handleToggleGroup(manageGroupsUserId, g.id, isMember);
                    }}
                  />
                  <Label className="text-sm cursor-pointer">{g.name}</Label>
                </div>
              );
            })}
            {activeGroups.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-3">Brak aktywnych grup</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add User Dialog */}
      <Dialog open={addUserOpen} onOpenChange={setAddUserOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dodaj nowego użytkownika</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Imię i nazwisko</Label>
              <Input value={newUserFullName} onChange={e => setNewUserFullName(e.target.value)} placeholder="Jan Kowalski" />
            </div>
            <div className="space-y-1">
              <Label>E-mail</Label>
              <Input type="email" value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)} placeholder="jan@firma.pl" />
            </div>
            <p className="text-xs text-muted-foreground">
              Użytkownik otrzyma konto z losowym hasłem. Będzie mógł je zresetować przez formularz logowania.
            </p>
            <Button onClick={handleAddUser} className="w-full" disabled={!newUserEmail.trim() || !newUserFullName.trim() || addingUser}>
              {addingUser ? "Dodawanie..." : "Dodaj użytkownika"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Role Dialog */}
      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Przypisz rolę użytkownikowi</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Użytkownik</Label>
              <Select value={assignUserId} onValueChange={setAssignUserId}>
                <SelectTrigger><SelectValue placeholder="Wybierz użytkownika" /></SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.user_id} value={u.user_id}>{u.full_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Rola</Label>
              <Select value={assignRole} onValueChange={setAssignRole}>
                <SelectTrigger><SelectValue placeholder="Wybierz rolę" /></SelectTrigger>
                <SelectContent>
                  {ALL_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleAssignRole} className="w-full" disabled={!assignUserId || !assignRole}>
              Przypisz rolę
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
