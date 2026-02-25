import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Plus, Users, UserPlus, Trash2, Edit } from "lucide-react";

interface UserGroup {
  id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
}

interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
}

interface Profile {
  user_id: string;
  full_name: string;
}

interface Props {
  readOnly?: boolean;
}

export default function UserGroupsManagement({ readOnly }: Props) {
  const [groups, setGroups] = useState<UserGroup[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [editGroup, setEditGroup] = useState<UserGroup | null>(null);
  const [newName, setNewName] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [membersGroupId, setMembersGroupId] = useState<string | null>(null);
  const [addUserId, setAddUserId] = useState("");

  const load = async () => {
    const [g, m, p] = await Promise.all([
      supabase.from("user_groups").select("*").order("sort_order"),
      supabase.from("user_group_members").select("*"),
      supabase.from("profiles").select("user_id, full_name").order("full_name"),
    ]);
    setGroups((g.data as any[]) ?? []);
    setMembers((m.data as any[]) ?? []);
    setProfiles((p.data as any[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const handleSaveGroup = async () => {
    const name = (editGroup ? editGroup.name : newName).trim();
    if (!name) return;
    if (editGroup) {
      await supabase.from("user_groups").update({ name: editGroup.name, is_active: editGroup.is_active } as any).eq("id", editGroup.id);
    } else {
      await supabase.from("user_groups").insert({ name, sort_order: groups.length + 1 } as any);
    }
    toast({ title: editGroup ? "Zaktualizowano grupę" : "Dodano grupę" });
    setEditGroup(null);
    setNewName("");
    setDialogOpen(false);
    load();
  };

  const toggleActive = async (g: UserGroup) => {
    await supabase.from("user_groups").update({ is_active: !g.is_active } as any).eq("id", g.id);
    load();
  };

  const addMember = async () => {
    if (!membersGroupId || !addUserId) return;
    const exists = members.some(m => m.group_id === membersGroupId && m.user_id === addUserId);
    if (exists) { toast({ title: "Użytkownik już należy do tej grupy" }); return; }
    await supabase.from("user_group_members").insert({ group_id: membersGroupId, user_id: addUserId } as any);
    setAddUserId("");
    toast({ title: "Dodano do grupy" });
    load();
  };

  const removeMember = async (id: string) => {
    await supabase.from("user_group_members").delete().eq("id", id);
    toast({ title: "Usunięto z grupy" });
    load();
  };

  const groupMembers = members.filter(m => m.group_id === membersGroupId);
  const selectedGroup = groups.find(g => g.id === membersGroupId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Users className="h-5 w-5" /> Grupy użytkowników (kolejki)
        </h2>
        {!readOnly && (
          <Button size="sm" className="gap-1.5" onClick={() => { setEditGroup(null); setNewName(""); setDialogOpen(true); }}>
            <Plus className="h-4 w-4" /> Nowa grupa
          </Button>
        )}
      </div>

      <div className="border border-border rounded-lg overflow-hidden">
        <div className="grid grid-cols-[1fr_100px_100px_80px] gap-2 px-3 py-2 bg-muted/50 text-xs font-medium text-muted-foreground border-b border-border">
          <span>Nazwa</span>
          <span>Członków</span>
          <span>Status</span>
          <span>Akcje</span>
        </div>
        {groups.map(g => {
          const memberCount = members.filter(m => m.group_id === g.id).length;
          return (
            <div key={g.id} className="grid grid-cols-[1fr_100px_100px_80px] gap-2 px-3 py-2 border-b border-border last:border-b-0 items-center hover:bg-muted/30">
              <span className="text-sm font-medium">{g.name}</span>
              <button
                className="text-sm text-primary hover:underline text-left"
                onClick={() => setMembersGroupId(g.id)}
              >
                {memberCount} osób
              </button>
              <Badge variant={g.is_active ? "default" : "secondary"} className="text-[10px] w-fit">
                {g.is_active ? "Aktywna" : "Nieaktywna"}
              </Badge>
              <div className="flex gap-1">
                {!readOnly && (
                  <>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditGroup(g); setDialogOpen(true); }}>
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleActive(g)}>
                      <Switch checked={g.is_active} className="scale-75" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          );
        })}
        {groups.length === 0 && (
          <div className="py-8 text-center text-sm text-muted-foreground">Brak grup</div>
        )}
      </div>

      {/* Members panel */}
      {membersGroupId && selectedGroup && (
        <div className="border border-border rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <UserPlus className="h-4 w-4" /> Członkowie: {selectedGroup.name}
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setMembersGroupId(null)}>Zamknij</Button>
          </div>

          {!readOnly && (
            <div className="flex gap-2">
              <Select value={addUserId} onValueChange={setAddUserId}>
                <SelectTrigger className="flex-1"><SelectValue placeholder="Wybierz użytkownika" /></SelectTrigger>
                <SelectContent>
                  {profiles
                    .filter(p => !groupMembers.some(m => m.user_id === p.user_id))
                    .map(p => (
                      <SelectItem key={p.user_id} value={p.user_id}>{p.full_name || "Bez nazwy"}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={addMember} disabled={!addUserId}>Dodaj</Button>
            </div>
          )}

          <div className="space-y-1">
            {groupMembers.map(m => {
              const profile = profiles.find(p => p.user_id === m.user_id);
              return (
                <div key={m.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/50">
                  <span className="text-sm">{profile?.full_name || "Nieznany"}</span>
                  {!readOnly && (
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" onClick={() => removeMember(m.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              );
            })}
            {groupMembers.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-3">Brak członków w tej grupie</p>
            )}
          </div>
        </div>
      )}

      {/* Edit/Create dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{editGroup ? "Edytuj grupę" : "Nowa grupa"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label className="text-xs">Nazwa</Label>
              <Input
                value={editGroup ? editGroup.name : newName}
                onChange={e => editGroup ? setEditGroup({ ...editGroup, name: e.target.value }) : setNewName(e.target.value)}
                placeholder="Nazwa grupy"
              />
            </div>
            {editGroup && (
              <div className="flex items-center gap-2">
                <Switch checked={editGroup.is_active} onCheckedChange={v => setEditGroup({ ...editGroup, is_active: v })} />
                <Label className="text-xs">Aktywna</Label>
              </div>
            )}
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Anuluj</Button>
              <Button onClick={handleSaveGroup}>Zapisz</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
