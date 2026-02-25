import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { logTimelineEvent } from "@/utils/timelineLogger";
import { Plus, Trash2, Building2, Search, User } from "lucide-react";

interface ClientEditDialogProps {
  clientId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => void;
}

type PhoneRow = { label: string; phone: string; id?: string };
type EmailRow = { label: string; email: string; id?: string };

const phoneLabelOptions = [
  { value: "Komórkowy", label: "Komórkowy" },
  { value: "Służbowy", label: "Służbowy" },
  { value: "Domowy", label: "Domowy" },
  { value: "Inny", label: "Inny" },
];

const emailLabelOptions = [
  { value: "Prywatny", label: "Prywatny" },
  { value: "Służbowy", label: "Służbowy" },
  { value: "Inny", label: "Inny" },
];

export default function ClientEditDialog({ clientId, open, onOpenChange, onUpdated }: ClientEditDialogProps) {
  // Common
  const [clientType, setClientType] = useState("individual");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [notes, setNotes] = useState("");
  const [nip, setNip] = useState("");
  const [saving, setSaving] = useState(false);
  const [nipLoading, setNipLoading] = useState(false);

  // Individual
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  // Company
  const [companyName, setCompanyName] = useState("");

  // Contacts (representatives for company, primary for individual)
  const [contacts, setContacts] = useState<any[]>([]);
  const [phones, setPhones] = useState<PhoneRow[]>([{ label: "Komórkowy", phone: "" }]);
  const [emails, setEmails] = useState<EmailRow[]>([{ label: "Prywatny", email: "" }]);
  const [primaryContactId, setPrimaryContactId] = useState<string | null>(null);

  useEffect(() => {
    if (clientId && open) {
      loadData();
    }
  }, [clientId, open]);

  const loadData = async () => {
    if (!clientId) return;

    const [clientRes, contactsRes] = await Promise.all([
      supabase.from("clients").select("*").eq("id", clientId).maybeSingle(),
      supabase.from("contacts").select("*").eq("client_id", clientId).order("is_primary", { ascending: false }),
    ]);

    const client = clientRes.data;
    if (client) {
      setClientType(client.client_type ?? "individual");
      setNip(client.nip ?? "");
      setAddress(client.address ?? "");
      setCity(client.city ?? "");
      setPostalCode(client.postal_code ?? "");
      setNotes(client.notes ?? "");

      if (client.client_type === "company") {
        setCompanyName(client.name ?? "");
      } else {
        const parts = (client.name ?? "").split(" ");
        setFirstName(parts[0] ?? "");
        setLastName(parts.slice(1).join(" "));
      }
    }

    const allContacts = contactsRes.data ?? [];
    setContacts(allContacts);

    const primary = allContacts.find((c: any) => c.is_primary) ?? allContacts[0];
    if (primary) {
      setPrimaryContactId(primary.id);
      if (client?.client_type !== "company") {
        setFirstName(primary.first_name ?? "");
        setLastName(primary.last_name ?? "");
      }

      const [phonesRes, emailsRes] = await Promise.all([
        supabase.from("contact_phones").select("*").eq("contact_id", primary.id),
        supabase.from("contact_emails").select("*").eq("contact_id", primary.id),
      ]);

      const mapLabel = (l: string | null, type: "phone" | "email") => {
        if (!l) return type === "phone" ? "Komórkowy" : "Prywatny";
        const mapped: Record<string, string> = { Work: "Służbowy", Home: "Domowy", Mobile: "Komórkowy", Other: "Inny", główny: type === "phone" ? "Komórkowy" : "Prywatny" };
        return mapped[l] ?? l;
      };

      const loadedPhones: PhoneRow[] = (phonesRes.data ?? []).map(p => ({ id: p.id, label: mapLabel(p.label, "phone"), phone: p.phone }));
      const loadedEmails: EmailRow[] = (emailsRes.data ?? []).map(e => ({ id: e.id, label: mapLabel(e.label, "email"), email: e.email }));

      if (loadedPhones.length === 0 && primary.phone) {
        loadedPhones.push({ label: "Komórkowy", phone: primary.phone });
      }
      if (loadedEmails.length === 0 && primary.email) {
        loadedEmails.push({ label: "Prywatny", email: primary.email });
      }

      setPhones(loadedPhones.length > 0 ? loadedPhones : [{ label: "Komórkowy", phone: "" }]);
      setEmails(loadedEmails.length > 0 ? loadedEmails : [{ label: "Prywatny", email: "" }]);
    } else {
      setPrimaryContactId(null);
      setPhones([{ label: "Komórkowy", phone: "" }]);
      setEmails([{ label: "Prywatny", email: "" }]);
    }
  };

  const handleNipLookup = async () => {
    const cleanNip = nip.replace(/[^0-9]/g, "");
    if (cleanNip.length !== 10) {
      toast({ title: "Błąd", description: "NIP musi mieć 10 cyfr", variant: "destructive" });
      return;
    }
    setNipLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("nip-lookup", {
        body: { nip: cleanNip },
      });
      if (error || data?.error) {
        toast({ title: "Nie znaleziono", description: data?.error || "Błąd wyszukiwania", variant: "destructive" });
      } else {
        if (data.name) setCompanyName(data.name);
        if (data.address) setAddress(data.address);
        toast({ title: "Pobrano dane z GUS" });
      }
    } catch {
      toast({ title: "Błąd połączenia z GUS", variant: "destructive" });
    }
    setNipLoading(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) return;
    setSaving(true);

    const isCompany = clientType === "company";
    const fullName = isCompany ? companyName.trim() : `${firstName} ${lastName}`.trim();

    const { error: clientError } = await supabase.from("clients").update({
      name: fullName,
      client_type: clientType,
      nip: nip || null,
      address: address || null,
      city: city || null,
      postal_code: postalCode || null,
      notes: notes || null,
    } as any).eq("id", clientId);

    if (clientError) {
      toast({ title: "Błąd", description: clientError.message, variant: "destructive" });
      setSaving(false);
      return;
    }

    // Save primary contact phones/emails
    const contactFirstName = isCompany ? (contacts.find(c => c.is_primary)?.first_name ?? firstName) : firstName;
    const contactLastName = isCompany ? (contacts.find(c => c.is_primary)?.last_name ?? lastName) : lastName;

    const primaryPhone = phones.find(p => p.phone)?.phone || null;
    const primaryEmail = emails.find(e => e.email)?.email || null;

    if (primaryContactId) {
      await supabase.from("contacts").update({
        first_name: contactFirstName,
        last_name: contactLastName,
        phone: primaryPhone,
        email: primaryEmail,
      }).eq("id", primaryContactId);

      await supabase.from("contact_phones").delete().eq("contact_id", primaryContactId);
      const phonesToInsert = phones.filter(p => p.phone.trim()).map(p => ({
        contact_id: primaryContactId,
        label: p.label,
        phone: p.phone.trim(),
      }));
      if (phonesToInsert.length > 0) {
        await supabase.from("contact_phones").insert(phonesToInsert);
      }

      await supabase.from("contact_emails").delete().eq("contact_id", primaryContactId);
      const emailsToInsert = emails.filter(e => e.email.trim()).map(e => ({
        contact_id: primaryContactId,
        label: e.label,
        email: e.email.trim(),
      }));
      if (emailsToInsert.length > 0) {
        await supabase.from("contact_emails").insert(emailsToInsert);
      }
    } else {
      const { data: newContact } = await supabase.from("contacts").insert({
        client_id: clientId,
        first_name: contactFirstName,
        last_name: contactLastName,
        phone: primaryPhone,
        email: primaryEmail,
        is_primary: true,
      }).select("id").maybeSingle();

      if (newContact) {
        const phonesToInsert = phones.filter(p => p.phone.trim()).map(p => ({
          contact_id: newContact.id,
          label: p.label,
          phone: p.phone.trim(),
        }));
        if (phonesToInsert.length > 0) {
          await supabase.from("contact_phones").insert(phonesToInsert);
        }
        const emailsToInsert = emails.filter(e => e.email.trim()).map(e => ({
          contact_id: newContact.id,
          label: e.label,
          email: e.email.trim(),
        }));
        if (emailsToInsert.length > 0) {
          await supabase.from("contact_emails").insert(emailsToInsert);
        }
      }
    }

    setSaving(false);
    await logTimelineEvent({
      eventType: "client_updated",
      title: "Zaktualizowano dane klienta",
      clientId: clientId!,
      entityType: "client",
      entityId: clientId!,
    });
    toast({ title: "Dane zaktualizowane" });
    onOpenChange(false);
    onUpdated();
  };

  const isCompany = clientType === "company";
  const displayInitials = isCompany
    ? (companyName?.[0] ?? "F").toUpperCase()
    : `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6 max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSave} className="space-y-4">
          {/* Avatar + type toggle */}
          <div className="flex items-center justify-between">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary text-xl font-semibold">
              {isCompany ? <Building2 className="h-7 w-7" /> : displayInitials}
            </div>
            <Button
              type="button"
              variant={isCompany ? "default" : "outline"}
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setClientType(isCompany ? "individual" : "company")}
            >
              {isCompany ? <Building2 className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
              {isCompany ? "Firma" : "Osoba prywatna"}
            </Button>
          </div>

          {isCompany ? (
            <>
              {/* NIP + GUS */}
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">NIP</label>
                <div className="flex gap-2 items-end">
                  <Input
                    value={nip}
                    onChange={e => setNip(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary flex-1"
                    placeholder="0000000000"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1 text-xs shrink-0"
                    onClick={handleNipLookup}
                    disabled={nipLoading}
                  >
                    <Search className="h-3.5 w-3.5" />
                    {nipLoading ? "Szukam..." : "GUS"}
                  </Button>
                </div>
              </div>

              {/* Company name */}
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwa firmy *</label>
                <Input
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                  required
                  className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                />
              </div>

              {/* Company address fields */}
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica / nr domu</label>
                <Input
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</label>
                  <Input
                    value={postalCode}
                    onChange={e => setPostalCode(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                    placeholder="00-000"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</label>
                  <Input
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                  />
                </div>
              </div>

              {/* Separator - representative section */}
              <div className="border-t border-border pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Przedstawiciel firmy
                </div>
              </div>

              {/* Representative name */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Imię</label>
                  <Input
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwisko</label>
                  <Input
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                  />
                </div>
              </div>

              {/* Other representatives (read-only list, managed via profile contacts) */}
              {contacts.filter(c => !c.is_primary).length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] text-muted-foreground">Pozostali przedstawiciele (edytuj w profilu klienta):</div>
                  {contacts.filter(c => !c.is_primary).map(c => (
                    <div key={c.id} className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <User className="h-3 w-3" />
                      {c.first_name} {c.last_name}
                      {c.position && <span className="text-[10px]">· {c.position}</span>}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Individual: First / Last name */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Imię *</label>
                  <Input
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    required
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Nazwisko</label>
                  <Input
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                  />
                </div>
              </div>

              {/* Address fields */}
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ulica / nr domu</label>
                <Input
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Kod pocztowy</label>
                  <Input
                    value={postalCode}
                    onChange={e => setPostalCode(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                    placeholder="00-000"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Miasto</label>
                  <Input
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                  />
                </div>
              </div>
            </>
          )}

          {/* Phones */}
          {phones.map((p, i) => (
            <div key={i} className="flex items-end gap-2">
              <div className="w-28 shrink-0">
                <Select value={p.label} onValueChange={v => { const n = [...phones]; n[i].label = v; setPhones(n); }}>
                  <SelectTrigger className="h-8 text-xs border-0 border-b border-border rounded-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {phoneLabelOptions.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Telefon</label>
                <Input
                  value={p.phone}
                  onChange={e => { const n = [...phones]; n[i].phone = e.target.value; setPhones(n); }}
                  className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                />
              </div>
              {phones.length > 1 && (
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setPhones(phones.filter((_, j) => j !== i))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
              {i === phones.length - 1 && (
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setPhones([...phones, { label: "Komórkowy", phone: "" }])}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}

          {/* Emails */}
          {emails.map((em, i) => (
            <div key={i} className="flex items-end gap-2">
              <div className="w-28 shrink-0">
                <Select value={em.label} onValueChange={v => { const n = [...emails]; n[i].label = v; setEmails(n); }}>
                  <SelectTrigger className="h-8 text-xs border-0 border-b border-border rounded-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {emailLabelOptions.map(l => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Email</label>
                <Input
                  type="email"
                  value={em.email}
                  onChange={e => { const n = [...emails]; n[i].email = e.target.value; setEmails(n); }}
                  className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
                />
              </div>
              {emails.length > 1 && (
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setEmails(emails.filter((_, j) => j !== i))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
              {i === emails.length - 1 && (
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => setEmails([...emails, { label: "Prywatny", email: "" }])}>
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}

          {/* Notes */}
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notatki</label>
            <Input
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="mt-1 border-0 border-b border-border rounded-none px-0 focus-visible:ring-0 focus-visible:border-primary"
              placeholder="..."
            />
          </div>

          {/* Submit */}
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? "Zapisuję..." : "Zaktualizuj kontakt"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
