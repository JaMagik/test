import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Pencil, User, MapPin, TrendingUp, Wrench, Phone, Mail, Building2, Clock, Paperclip, Plus, Trash2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import ClientEditDialog from "@/components/clients/ClientEditDialog";
import ClientAttachments from "@/components/clients/ClientAttachments";
import DealDetailDialog from "@/components/deals/DealDetailDialog";
import ActivityQuickButtons from "@/components/activities/ActivityQuickButtons";
import TimelineView from "@/components/timeline/TimelineView";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const ACTIVITY_ICONS: Record<string, string> = {
  note: "📝", call: "📞", email: "✉️", visit: "🏠", status_change: "🔄",
  file_upload: "📎", system: "⚙️",
};

export default function ClientProfile() {
  const { id } = useParams<{ id: string }>();
  const [client, setClient] = useState<any>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [properties, setProperties] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [stages, setStages] = useState<any[]>([]);
  const [scopeTypeDefs, setScopeTypeDefs] = useState<any[]>([]);

  const [editOpen, setEditOpen] = useState(false);
  const [contactDialog, setContactDialog] = useState(false);
  const [contactForm, setContactForm] = useState({ first_name: "", last_name: "", phone: "", email: "", position: "" });
  const [detailDealId, setDetailDealId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [allPhones, setAllPhones] = useState<string[]>([]);
  const [allEmails, setAllEmails] = useState<string[]>([]);

  const PIPELINE_ID = "00000000-0000-0000-0000-000000000001";

  const loadAll = async () => {
    if (!id) return;
    const [c, co, pr, d, t, a, st, scp] = await Promise.all([
      supabase.from("clients").select("*").eq("id", id).maybeSingle(),
      supabase.from("contacts").select("*").eq("client_id", id).order("is_primary", { ascending: false }),
      supabase.from("properties").select("*").eq("client_id", id),
      supabase.from("deals").select("*, deal_items(*)").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("service_tickets").select("*").eq("client_id", id).order("created_at", { ascending: false }),
      supabase.from("activities").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(50),
      supabase.from("pipeline_stages").select("*").eq("pipeline_id", PIPELINE_ID).order("sort_order"),
      supabase.from("scope_type_definitions").select("*").eq("is_active", true).order("sort_order"),
    ]);
    setClient(c.data);
    setContacts(co.data ?? []);
    setProperties(pr.data ?? []);
    setDeals((d.data as any) ?? []);
    setTickets(t.data ?? []);
    setActivities(a.data ?? []);
    setStages((st.data as any) ?? []);
    setScopeTypeDefs((scp.data as any) ?? []);

    const allContacts = co.data ?? [];
    if (allContacts.length > 0) {
      const cIds = allContacts.map((ct: any) => ct.id);
      const [pRes, eRes] = await Promise.all([
        supabase.from("contact_phones").select("phone").in("contact_id", cIds),
        supabase.from("contact_emails").select("email").in("contact_id", cIds),
      ]);
      const phones = (pRes.data ?? []).map((p: any) => p.phone).filter(Boolean);
      const emails = (eRes.data ?? []).map((e: any) => e.email).filter(Boolean);
      setAllPhones([...new Set(phones)]);
      setAllEmails([...new Set(emails)]);
    } else {
      setAllPhones([]);
      setAllEmails([]);
    }
  };

  useEffect(() => { loadAll(); }, [id]);

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("contacts").insert({
      client_id: id, first_name: contactForm.first_name, last_name: contactForm.last_name,
      phone: contactForm.phone || null, email: contactForm.email || null, position: contactForm.position || null,
    });
    if (error) { toast({ title: "Błąd", description: error.message, variant: "destructive" }); }
    else {
      toast({ title: "Kontakt dodany" });
      setContactDialog(false);
      setContactForm({ first_name: "", last_name: "", phone: "", email: "", position: "" });
      loadAll();
    }
  };

  const deleteContact = async (contactId: string) => {
    // Delete related phones and emails first
    await Promise.all([
      supabase.from("contact_phones").delete().eq("contact_id", contactId),
      supabase.from("contact_emails").delete().eq("contact_id", contactId),
    ]);
    const { error } = await supabase.from("contacts").delete().eq("id", contactId);
    if (error) { toast({ title: "Błąd", description: error.message, variant: "destructive" }); }
    else {
      toast({ title: "Kontakt usunięty" });
      loadAll();
    }
  };

  if (!client) return <div className="p-8 text-center text-muted-foreground">Ładowanie...</div>;

  // Categorize deals
  const activeDeals = deals.filter((d: any) => {
    const stage = stages.find((s: any) => s.id === d.pipeline_stage_id);
    return !stage?.is_win && !stage?.is_loss && !d.is_deferred;
  });
  const wonDeals = deals.filter((d: any) => stages.find((s: any) => s.id === d.pipeline_stage_id)?.is_win);
  const lostDeals = deals.filter((d: any) => stages.find((s: any) => s.id === d.pipeline_stage_id)?.is_loss);
  const deferredDeals = deals.filter((d: any) => d.is_deferred);

  const calcNet = (dealsList: any[]) => {
    let net = 0;
    dealsList.forEach((d: any) => {
      const items = d.deal_items ?? [];
      if (items.length > 0) {
        net += items.reduce((s: number, i: any) => s + (i.quantity * i.unit_price), 0);
      } else {
        net += Number(d.value) || 0;
      }
    });
    return net;
  };

  const activeNet = calcNet(activeDeals);
  const wonNet = calcNet(wonDeals);
  const lostNet = calcNet(lostDeals);
  const deferredNet = calcNet(deferredDeals);

  // Donut chart data - only active deals grouped by pipeline stage (exclude won, lost, deferred)
  const stageGroups: Record<string, { name: string; color: string; count: number; net: number }> = {};
  activeDeals.forEach((d: any) => {
    const stage = stages.find((s: any) => s.id === d.pipeline_stage_id);
    if (!stage) return;
    if (!stageGroups[stage.id]) {
      stageGroups[stage.id] = { name: stage.name, color: stage.color ?? "#3b82f6", count: 0, net: 0 };
    }
    stageGroups[stage.id].count++;
    const items = d.deal_items ?? [];
    stageGroups[stage.id].net += items.length > 0
      ? items.reduce((s: number, i: any) => s + (i.quantity * i.unit_price), 0)
      : (Number(d.value) || 0);
  });
  const chartData = Object.values(stageGroups).filter(g => g.count > 0);

  const getScopeLabels = (deal: any) => {
    const types = deal.scope_types ?? [];
    if (types.length > 0) {
      return types.map((id: string) => {
        const def = scopeTypeDefs.find((s: any) => s.id === id);
        return def ? { name: def.name, color: def.color } : null;
      }).filter(Boolean);
    }
    const fallback: Record<string, string> = {
      heat_source: "Pompa ciepła / Kocioł", windows: "Okna", doors: "Drzwi",
      hrv: "Rekuperacja", plumbing: "Hydraulika", thermomodernization: "Termomodernizacja", other: "Inne",
    };
    return [{ name: fallback[deal.scope_type] ?? deal.scope_type, color: "#6b7280" }];
  };

  const getStageBadge = (deal: any) => {
    if (deal.is_deferred) return <Badge className="bg-yellow-500 text-white">Na później</Badge>;
    const stage = stages.find((s: any) => s.id === deal.pipeline_stage_id);
    if (!stage) return <Badge variant="secondary">—</Badge>;
    if (stage.is_win) return <Badge className="bg-success text-success-foreground">Wygrana</Badge>;
    if (stage.is_loss) return <Badge variant="destructive">Przegrana</Badge>;
    return <Badge style={{ backgroundColor: stage.color, color: "#fff" }}>{stage.name}</Badge>;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/clients">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <h1 className="text-2xl font-bold">{client.name}</h1>
      </div>

      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        {/* LEFT PANEL */}
        <div className="space-y-4">
          <Card className="border-border/50">
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                    {client.client_type === "company" ? <Building2 className="h-7 w-7 text-primary" /> : <User className="h-7 w-7 text-primary" />}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold">{client.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {client.client_type === "company" ? "Firma" : "Osoba prywatna"}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setEditOpen(true)}>
                  <Pencil className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-2 text-sm">
                {allPhones.length > 0 && allPhones.map((phone, i) => (
                  <div key={`phone-${i}`} className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="h-3.5 w-3.5" /> <a href={`tel:${phone.replace(/\s/g, "")}`} className="hover:text-primary transition-colors">{phone}</a>
                  </div>
                ))}
                {allEmails.length > 0 && allEmails.map((email, i) => (
                  <div key={`email-${i}`} className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" /> <a href={`mailto:${email}`} className="hover:text-primary transition-colors">{email}</a>
                  </div>
                ))}
                {(client.address || client.city) && (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    {[client.address, client.city, client.postal_code].filter(Boolean).join(", ")}
                  </div>
                )}
                {client.nip && <div className="text-muted-foreground text-xs mt-1">NIP: {client.nip}</div>}
              </div>
            </CardContent>
          </Card>

          {/* Quick activity buttons */}
          <Card className="border-border/50">
            <CardContent className="p-4">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Szybkie działania</div>
              <ActivityQuickButtons clientId={id} onCreated={loadAll} />
            </CardContent>
          </Card>

          {/* Donut Chart & Stats */}
          <Card className="border-border/50">
            <CardContent className="p-4 space-y-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Wgląd w transakcje</div>
              
              {chartData.length > 0 && (
                <div className="flex items-center gap-4">
                  <div className="w-[140px] h-[140px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={chartData} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={35} outerRadius={60} paddingAngle={2}>
                          {chartData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: any, name: string) => [`${value}`, name]} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-1.5">
                    {chartData.map((entry, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs">
                        <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
                        <span className="text-muted-foreground flex-1">{entry.name}</span>
                        <span className="font-semibold">{entry.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg bg-muted/50 p-2">
                  <p className="text-lg font-bold">{activeDeals.length}</p>
                  <p className="text-[10px] text-muted-foreground">W trakcie</p>
                  {activeNet > 0 && <p className="text-[10px] font-semibold">{activeNet.toLocaleString("pl-PL")} PLN</p>}
                </div>
                <div className="rounded-lg bg-yellow-500/10 p-2">
                  <p className="text-lg font-bold text-yellow-600">{deferredDeals.length}</p>
                  <p className="text-[10px] text-muted-foreground">Na później</p>
                  {deferredNet > 0 && <p className="text-[10px] font-semibold text-yellow-600">{deferredNet.toLocaleString("pl-PL")} PLN</p>}
                </div>
                <div className="rounded-lg bg-success/10 p-2">
                  <p className="text-lg font-bold text-success">{wonDeals.length}</p>
                  <p className="text-[10px] text-muted-foreground">Wygrane</p>
                  {wonNet > 0 && <p className="text-[10px] font-semibold text-success">{wonNet.toLocaleString("pl-PL")} PLN</p>}
                </div>
                <div className="rounded-lg bg-destructive/10 p-2">
                  <p className="text-lg font-bold text-destructive">{lostDeals.length}</p>
                  <p className="text-[10px] text-muted-foreground">Przegrane</p>
                  {lostNet > 0 && <p className="text-[10px] font-semibold text-destructive">{lostNet.toLocaleString("pl-PL")} PLN</p>}
                </div>
              </div>

              <div className="border-t border-border pt-2 text-xs text-muted-foreground">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><Wrench className="h-3 w-3" /> Serwis</span>
                  <Badge variant="secondary" className="text-[10px]">{tickets.length}</Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Contacts list */}
          {contacts.length > 0 && (
            <Card className="border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2"><User className="h-4 w-4 text-primary" /> Kontakty ({contacts.length})</span>
                  <Dialog open={contactDialog} onOpenChange={setContactDialog}>
                    <DialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-6 w-6"><Plus className="h-3.5 w-3.5" /></Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>Dodaj kontakt</DialogTitle></DialogHeader>
                      <form onSubmit={addContact} className="space-y-3 mt-2">
                        <div className="grid grid-cols-2 gap-3">
                          <div><Label>Imię *</Label><Input required value={contactForm.first_name} onChange={e => setContactForm(f => ({ ...f, first_name: e.target.value }))} /></div>
                          <div><Label>Nazwisko</Label><Input value={contactForm.last_name} onChange={e => setContactForm(f => ({ ...f, last_name: e.target.value }))} /></div>
                        </div>
                        <div><Label>Stanowisko</Label><Input value={contactForm.position} onChange={e => setContactForm(f => ({ ...f, position: e.target.value }))} /></div>
                        <div><Label>Telefon</Label><Input value={contactForm.phone} onChange={e => setContactForm(f => ({ ...f, phone: e.target.value }))} /></div>
                        <div><Label>E-mail</Label><Input value={contactForm.email} onChange={e => setContactForm(f => ({ ...f, email: e.target.value }))} /></div>
                        <Button type="submit" className="w-full">Dodaj kontakt</Button>
                      </form>
                    </DialogContent>
                  </Dialog>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {contacts.map(c => (
                  <div key={c.id} className="rounded-lg border border-border/50 p-2.5 text-xs group flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">{c.first_name} {c.last_name} {c.is_primary && <span className="text-[10px] text-primary ml-1">główny</span>}</div>
                      {c.position && <div className="text-muted-foreground text-[10px]">{c.position}</div>}
                      {c.phone && <div className="text-muted-foreground flex items-center gap-1 mt-0.5"><Phone className="h-3 w-3" />{c.phone}</div>}
                      {c.email && <div className="text-muted-foreground flex items-center gap-1"><Mail className="h-3 w-3" />{c.email}</div>}
                    </div>
                    {!c.is_primary && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive"
                        onClick={() => deleteContact(c.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {properties.length > 0 && (
            <Card className="border-border/50">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-warning" /> Adresy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {properties.map(p => (
                  <div key={p.id} className="rounded-lg border border-border/50 p-2.5 text-xs">
                    <div className="font-medium">{p.label}</div>
                    <div className="text-muted-foreground">{p.address}{p.city ? `, ${p.city}` : ""}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* RIGHT PANEL */}
        <div>
          <Tabs defaultValue="info">
            <TabsList className="flex w-full h-auto flex-wrap gap-1 bg-muted/50 p-1 rounded-lg mb-4">
              <TabsTrigger value="info" className="gap-1.5 text-xs flex-1 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <TrendingUp className="h-3.5 w-3.5" /> Info
                {deals.length > 0 && (
                  <span className="ml-0.5 bg-primary text-primary-foreground rounded-full px-1.5 text-[10px] font-bold leading-4 min-w-[16px] text-center">{deals.length}</span>
                )}
              </TabsTrigger>
              <TabsTrigger value="activities" className="gap-1.5 text-xs flex-1 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <Clock className="h-3.5 w-3.5" /> Działania
              </TabsTrigger>
              <TabsTrigger value="attachments" className="gap-1.5 text-xs flex-1 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <Paperclip className="h-3.5 w-3.5" /> Załączniki
              </TabsTrigger>
              <TabsTrigger value="timeline" className="gap-1.5 text-xs flex-1 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <Clock className="h-3.5 w-3.5" /> Historia
              </TabsTrigger>
            </TabsList>

            {/* INFO - transakcje */}
            <TabsContent value="info" className="mt-0">
              {deals.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground text-sm">Brak szans sprzedaży</p>
              ) : (
                <div className="space-y-2">
                  {deals.map((d: any) => {
                    const itemsNet = (d.deal_items ?? []).reduce((s: number, i: any) => s + (i.quantity * i.unit_price), 0);
                    const net = itemsNet > 0 ? itemsNet : (Number(d.value) || 0);
                    const scopeLabels = getScopeLabels(d);
                    return (
                      <Card
                        key={d.id}
                        className="border-border/50 cursor-pointer hover:shadow-md transition-all hover:-translate-y-0.5"
                        onClick={() => { setDetailDealId(d.id); setDetailOpen(true); }}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm">{d.title}</div>
                              <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                {scopeLabels.map((s: any, idx: number) => (
                                  <Badge key={idx} variant="outline" className="text-[10px] px-1.5 py-0" style={{ borderColor: s.color, color: s.color }}>
                                    {s.name}
                                  </Badge>
                                ))}
                                <span className="text-xs text-muted-foreground">{new Date(d.created_at).toLocaleDateString("pl-PL")}</span>
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              {getStageBadge(d)}
                              {net > 0 && (
                                <div className="mt-1.5">
                                  <div className="text-sm font-bold">{net.toLocaleString("pl-PL", { minimumFractionDigits: 2 })} PLN netto</div>
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>

            {/* DZIAŁANIA */}
            <TabsContent value="activities" className="mt-0">
              <TimelineView clientId={id} mode="client" defaultCategory="activities" />
            </TabsContent>

            {/* ZAŁĄCZNIKI z podsekcjami */}
            <TabsContent value="attachments" className="mt-0">
              {id && <ClientAttachments clientId={id} showSubsections />}
            </TabsContent>

            {/* HISTORIA */}
            <TabsContent value="timeline" className="mt-0">
              <TimelineView clientId={id} mode="client" />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <ClientEditDialog clientId={id ?? null} open={editOpen} onOpenChange={setEditOpen} onUpdated={loadAll} />
      <DealDetailDialog dealId={detailDealId} open={detailOpen} onOpenChange={setDetailOpen} onUpdated={loadAll} stages={stages} />
    </div>
  );
}
