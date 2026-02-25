import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Save, Plus } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Props {
  dealId: string;
}

export default function DealAuditTab({ dealId }: Props) {
  const [audit, setAudit] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [buildingType, setBuildingType] = useState("");
  const [buildingArea, setBuildingArea] = useState("");
  const [roofType, setRoofType] = useState("");
  const [insulationStatus, setInsulationStatus] = useState("");
  const [heatingSystem, setHeatingSystem] = useState("");
  const [electricalCapacity, setElectricalCapacity] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [completedDate, setCompletedDate] = useState("");
  const [status, setStatus] = useState("planned");
  const [notes, setNotes] = useState("");

  useEffect(() => { loadAudit(); }, [dealId]);

  const loadAudit = async () => {
    setLoading(true);
    const { data } = await supabase.from("audits").select("*").eq("deal_id", dealId).maybeSingle();
    if (data) {
      setAudit(data);
      setBuildingType(data.building_type ?? "");
      setBuildingArea(data.building_area?.toString() ?? "");
      setRoofType(data.roof_type ?? "");
      setInsulationStatus(data.insulation_status ?? "");
      setHeatingSystem(data.heating_system_current ?? "");
      setElectricalCapacity(data.electrical_capacity ?? "");
      setScheduledDate(data.scheduled_date ?? "");
      setCompletedDate(data.completed_date ?? "");
      setStatus(data.status ?? "planned");
      setNotes(data.notes ?? "");
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      deal_id: dealId,
      building_type: buildingType || null,
      building_area: buildingArea ? parseFloat(buildingArea) : null,
      roof_type: roofType || null,
      insulation_status: insulationStatus || null,
      heating_system_current: heatingSystem || null,
      electrical_capacity: electricalCapacity || null,
      scheduled_date: scheduledDate || null,
      completed_date: completedDate || null,
      status,
      notes: notes || null,
    };

    if (audit) {
      await supabase.from("audits").update(payload).eq("id", audit.id);
    } else {
      await supabase.from("audits").insert(payload);
    }
    setSaving(false);
    toast({ title: "Audyt zapisany" });
    loadAudit();
  };

  const createAudit = async () => {
    await supabase.from("audits").insert({ deal_id: dealId });
    loadAudit();
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie...</p>;

  if (!audit) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-muted-foreground mb-3">Brak audytu dla tej transakcji</p>
        <Button onClick={createAudit} className="gap-1.5"><Plus className="h-4 w-4" /> Utwórz audyt</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">Parametry techniczne</h4>
        <Badge variant={status === "completed" ? "default" : "secondary"}>
          {status === "planned" ? "Zaplanowany" : status === "in_progress" ? "W trakcie" : "Zakończony"}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Typ budynku</Label>
          <Select value={buildingType} onValueChange={setBuildingType}>
            <SelectTrigger><SelectValue placeholder="Wybierz..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="dom_jednorodzinny">Dom jednorodzinny</SelectItem>
              <SelectItem value="dom_wielorodzinny">Dom wielorodzinny</SelectItem>
              <SelectItem value="blok">Blok mieszkalny</SelectItem>
              <SelectItem value="biurowiec">Biurowiec</SelectItem>
              <SelectItem value="hal_produkcyjna">Hala produkcyjna</SelectItem>
              <SelectItem value="inne">Inne</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Powierzchnia (m²)</Label>
          <Input type="number" value={buildingArea} onChange={e => setBuildingArea(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Typ dachu</Label>
          <Select value={roofType} onValueChange={setRoofType}>
            <SelectTrigger><SelectValue placeholder="Wybierz..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="plaski">Płaski</SelectItem>
              <SelectItem value="dwuspadowy">Dwuspadowy</SelectItem>
              <SelectItem value="wielospadowy">Wielospadowy</SelectItem>
              <SelectItem value="mansardowy">Mansardowy</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Stan izolacji</Label>
          <Select value={insulationStatus} onValueChange={setInsulationStatus}>
            <SelectTrigger><SelectValue placeholder="Wybierz..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="brak">Brak izolacji</SelectItem>
              <SelectItem value="slaba">Słaba</SelectItem>
              <SelectItem value="srednia">Średnia</SelectItem>
              <SelectItem value="dobra">Dobra</SelectItem>
              <SelectItem value="bardzo_dobra">Bardzo dobra</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Obecne ogrzewanie</Label>
          <Input value={heatingSystem} onChange={e => setHeatingSystem(e.target.value)} placeholder="np. Kocioł gazowy" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Moc przyłączeniowa</Label>
          <Input value={electricalCapacity} onChange={e => setElectricalCapacity(e.target.value)} placeholder="np. 15 kW" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Status audytu</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="planned">Zaplanowany</SelectItem>
              <SelectItem value="in_progress">W trakcie</SelectItem>
              <SelectItem value="completed">Zakończony</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Data planowana</Label>
          <Input type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} />
        </div>
        <div className="space-y-1 col-span-2">
          <Label className="text-xs">Data zakończenia</Label>
          <Input type="date" value={completedDate} onChange={e => setCompletedDate(e.target.value)} />
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Notatki audytu</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
      </div>

      <Button onClick={handleSave} disabled={saving} className="w-full gap-2">
        <Save className="h-4 w-4" /> {saving ? "Zapisuję..." : "Zapisz audyt"}
      </Button>
    </div>
  );
}
