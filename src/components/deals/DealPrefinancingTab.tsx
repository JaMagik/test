import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Save, Plus } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface Props {
  dealId: string;
}

export default function DealPrefinancingTab({ dealId }: Props) {
  const [info, setInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [programName, setProgramName] = useState("Czyste Powietrze");
  const [status, setStatus] = useState("draft");
  const [applicationNumber, setApplicationNumber] = useState("");
  const [applicationDate, setApplicationDate] = useState("");
  const [requestedAmount, setRequestedAmount] = useState("");
  const [grantedAmount, setGrantedAmount] = useState("");
  const [ownContribution, setOwnContribution] = useState("");
  const [prefinancingPercent, setPrefinancingPercent] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => { load(); }, [dealId]);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("prefinancing_info").select("*").eq("deal_id", dealId).maybeSingle();
    if (data) {
      setInfo(data);
      setProgramName(data.program_name ?? "Czyste Powietrze");
      setStatus(data.status ?? "draft");
      setApplicationNumber(data.application_number ?? "");
      setApplicationDate(data.application_date ?? "");
      setRequestedAmount(data.requested_amount?.toString() ?? "");
      setGrantedAmount(data.granted_amount?.toString() ?? "");
      setOwnContribution(data.own_contribution?.toString() ?? "");
      setPrefinancingPercent(data.prefinancing_percent?.toString() ?? "");
      setBankName(data.bank_name ?? "");
      setBankAccount(data.bank_account ?? "");
      setNotes(data.notes ?? "");
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      deal_id: dealId,
      program_name: programName,
      status,
      application_number: applicationNumber || null,
      application_date: applicationDate || null,
      requested_amount: requestedAmount ? parseFloat(requestedAmount) : null,
      granted_amount: grantedAmount ? parseFloat(grantedAmount) : null,
      own_contribution: ownContribution ? parseFloat(ownContribution) : null,
      prefinancing_percent: prefinancingPercent ? parseFloat(prefinancingPercent) : null,
      bank_name: bankName || null,
      bank_account: bankAccount || null,
      notes: notes || null,
    };

    if (info) {
      await supabase.from("prefinancing_info").update(payload).eq("id", info.id);
    } else {
      await supabase.from("prefinancing_info").insert(payload);
    }
    setSaving(false);
    toast({ title: "Dane dotacyjne zapisane" });
    load();
  };

  const createInfo = async () => {
    await supabase.from("prefinancing_info").insert({ deal_id: dealId });
    load();
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Ładowanie...</p>;

  if (!info) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-muted-foreground mb-3">Brak danych prefinansowania</p>
        <Button onClick={createInfo} className="gap-1.5"><Plus className="h-4 w-4" /> Dodaj prefinansowanie</Button>
      </div>
    );
  }

  const STATUS_LABELS: Record<string, string> = {
    draft: "Szkic", submitted: "Złożony", approved: "Zatwierdzony",
    rejected: "Odrzucony", paid: "Wypłacony",
  };

  return (
    <div className="space-y-4 mt-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold">Prefinansowanie / Dotacja</h4>
        <Badge variant={status === "approved" || status === "paid" ? "default" : "secondary"}>
          {STATUS_LABELS[status] ?? status}
        </Badge>
      </div>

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
          <Label className="text-xs">Status</Label>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Szkic</SelectItem>
              <SelectItem value="submitted">Złożony</SelectItem>
              <SelectItem value="approved">Zatwierdzony</SelectItem>
              <SelectItem value="rejected">Odrzucony</SelectItem>
              <SelectItem value="paid">Wypłacony</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Nr wniosku</Label>
          <Input value={applicationNumber} onChange={e => setApplicationNumber(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Data złożenia</Label>
          <Input type="date" value={applicationDate} onChange={e => setApplicationDate(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Kwota wnioskowana</Label>
          <Input type="number" value={requestedAmount} onChange={e => setRequestedAmount(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Kwota przyznana</Label>
          <Input type="number" value={grantedAmount} onChange={e => setGrantedAmount(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Wkład własny</Label>
          <Input type="number" value={ownContribution} onChange={e => setOwnContribution(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">% prefinansowania</Label>
          <Input type="number" value={prefinancingPercent} onChange={e => setPrefinancingPercent(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Bank</Label>
          <Input value={bankName} onChange={e => setBankName(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Nr konta</Label>
          <Input value={bankAccount} onChange={e => setBankAccount(e.target.value)} />
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs">Notatki</Label>
        <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
      </div>

      <Button onClick={handleSave} disabled={saving} className="w-full gap-2">
        <Save className="h-4 w-4" /> {saving ? "Zapisuję..." : "Zapisz dane dotacyjne"}
      </Button>
    </div>
  );
}
