import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Pencil, Eye, EyeOff } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface DictItem {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
}

type TableName = "reaction_channels" | "reaction_topics" | "reaction_outcomes";

interface Props {
  readOnly?: boolean;
}

function DictionaryList({ tableName, title, description, readOnly }: {
  tableName: TableName;
  title: string;
  description: string;
  readOnly?: boolean;
}) {
  const [items, setItems] = useState<DictItem[]>([]);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<DictItem | null>(null);
  const [editName, setEditName] = useState("");

  const load = async () => {
    const { data } = await supabase.from(tableName).select("*").order("sort_order");
    setItems((data as any[]) ?? []);
  };

  useEffect(() => { load(); }, []);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await supabase.from(tableName).insert({ name: newName.trim(), sort_order: items.length } as any);
    setNewName("");
    load();
    toast({ title: "Pozycja dodana" });
  };

  const handleDelete = async (id: string) => {
    await supabase.from(tableName).delete().eq("id", id);
    load();
    toast({ title: "Pozycja usunięta" });
  };

  const handleToggleActive = async (item: DictItem) => {
    await supabase.from(tableName).update({ is_active: !item.is_active } as any).eq("id", item.id);
    load();
    toast({ title: item.is_active ? "Dezaktywowano" : "Aktywowano" });
  };

  const handleEdit = (r: DictItem) => { setEditing(r); setEditName(r.name); };

  const handleSaveEdit = async () => {
    if (!editing || !editName.trim()) return;
    await supabase.from(tableName).update({ name: editName.trim() } as any).eq("id", editing.id);
    setEditing(null);
    load();
    toast({ title: "Pozycja zaktualizowana" });
  };

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>

      {!readOnly && (
        <div className="flex gap-2">
          <Input
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="Nowa pozycja..."
            className="h-8 text-sm"
            onKeyDown={e => e.key === "Enter" && handleAdd()}
          />
          <Button onClick={handleAdd} disabled={!newName.trim()} size="sm" className="gap-1">
            <Plus className="h-3.5 w-3.5" /> Dodaj
          </Button>
        </div>
      )}

      <div className="space-y-1.5">
        {items.map(item => (
          <Card key={item.id} className={`border-border/50 ${!item.is_active ? "opacity-50" : ""}`}>
            <CardContent className="p-2.5 flex items-center gap-2">
              <span className="font-medium text-sm flex-1">{item.name}</span>
              {!item.is_active && <Badge variant="secondary" className="text-[10px] h-5">nieaktywna</Badge>}
              {!readOnly && (
                <>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleToggleActive(item)} title={item.is_active ? "Dezaktywuj" : "Aktywuj"}>
                    {item.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEdit(item)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDelete(item.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        ))}
        {items.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">Brak pozycji.</p>}
      </div>

      <Dialog open={!!editing} onOpenChange={o => { if (!o) setEditing(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edytuj pozycję</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Nazwa</Label>
              <Input value={editName} onChange={e => setEditName(e.target.value)} />
            </div>
            <Button onClick={handleSaveEdit} className="w-full" disabled={!editName.trim()}>Zapisz</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ReactionDictionariesManagement({ readOnly }: Props) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Słowniki reakcji klienta</h2>
      <p className="text-sm text-muted-foreground">Konfiguracja list rozwijanych w modalu „Reakcja klienta".</p>

      <Tabs defaultValue="channels">
        <TabsList>
          <TabsTrigger value="channels" className="text-xs">Kanały reakcji</TabsTrigger>
          <TabsTrigger value="topics" className="text-xs">Tematy reakcji</TabsTrigger>
          <TabsTrigger value="outcomes" className="text-xs">Wyniki reakcji</TabsTrigger>
        </TabsList>

        <TabsContent value="channels" className="mt-3">
          <DictionaryList
            tableName="reaction_channels"
            title="Kanały reakcji"
            description="Kanały kontaktu klienta (np. Telefon, E-mail, SMS)."
            readOnly={readOnly}
          />
        </TabsContent>

        <TabsContent value="topics" className="mt-3">
          <DictionaryList
            tableName="reaction_topics"
            title="Tematy reakcji"
            description="Tematy, których dotyczy reakcja klienta."
            readOnly={readOnly}
          />
        </TabsContent>

        <TabsContent value="outcomes" className="mt-3">
          <DictionaryList
            tableName="reaction_outcomes"
            title="Wyniki reakcji"
            description="Wyniki kontaktu z klientem."
            readOnly={readOnly}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
