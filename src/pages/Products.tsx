import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Package, Search, Pencil, Trash2, Zap, Flame, Wind, Sun, ThermometerSun, DoorOpen, LayoutGrid } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const CATEGORIES = [
  { key: "all", label: "Wszystkie", icon: LayoutGrid },
  { key: "heat-pump", label: "Pompy ciepła", icon: ThermometerSun },
  { key: "boiler", label: "Kotły / Piece", icon: Flame },
  { key: "ac", label: "Klimatyzacja", icon: Zap },
  { key: "hrv", label: "Rekuperacja", icon: Wind },
  { key: "pv", label: "Fotowoltaika / Magazyny", icon: Sun },
  { key: "radiators", label: "Grzejniki", icon: ThermometerSun },
  { key: "insulation", label: "Elewacje", icon: Package },
  { key: "windows", label: "Okna", icon: DoorOpen },
  { key: "doors", label: "Drzwi", icon: DoorOpen },
  { key: "garage-doors", label: "Bramy", icon: DoorOpen },
  { key: "other", label: "Inne", icon: Package },
];

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(CATEGORIES.map(c => [c.key, c.label]));

const TYPE_LABELS: Record<string, string> = {
  product: "Produkt",
  service: "Usługa",
  complex: "Usługa kompleksowa",
};

interface Product {
  id: string;
  name: string;
  type: string;
  category: string;
  brand: string | null;
  power: string | null;
  default_price: number | null;
  description: string | null;
  is_active: boolean;
  tags: string[] | null;
}

const emptyForm = { name: "", type: "product", category: "heat-pump", brand: "", power: "", default_price: "", description: "" };

export default function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const load = async () => {
    let query = supabase.from("products").select("*").eq("is_active", true).order("sort_order").order("name");
    if (search) query = query.ilike("name", `%${search}%`);
    if (activeCategory !== "all") query = query.eq("category", activeCategory);
    const { data } = await query;
    setProducts((data as any) ?? []);
  };

  useEffect(() => { load(); }, [search, activeCategory]);

  const openCreate = () => {
    setEditingProduct(null);
    setForm({ ...emptyForm, category: activeCategory === "all" ? "heat-pump" : activeCategory });
    setDialogOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setForm({
      name: p.name,
      type: p.type,
      category: p.category || "other",
      brand: p.brand || "",
      power: p.power || "",
      default_price: p.default_price ? String(p.default_price) : "",
      description: p.description || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      type: form.type,
      category: form.category,
      brand: form.brand || null,
      power: form.power || null,
      default_price: form.default_price ? parseFloat(form.default_price) : null,
      description: form.description || null,
    };

    if (editingProduct) {
      const { error } = await supabase.from("products").update(payload).eq("id", editingProduct.id);
      if (error) {
        toast({ title: "Błąd", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Produkt zaktualizowany" });
        setDialogOpen(false);
        load();
      }
    } else {
      const { error } = await supabase.from("products").insert(payload);
      if (error) {
        toast({ title: "Błąd", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Produkt dodany" });
        setDialogOpen(false);
        setForm(emptyForm);
        load();
      }
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("products").update({ is_active: false }).eq("id", id);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Produkt usunięty" });
      setDeleteConfirm(null);
      load();
    }
  };

  // Group by category for display
  const grouped = products.reduce<Record<string, Product[]>>((acc, p) => {
    const cat = p.category || "other";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(p);
    return acc;
  }, {});

  const categoriesToShow = activeCategory === "all"
    ? CATEGORIES.filter(c => c.key !== "all" && grouped[c.key]?.length)
    : CATEGORIES.filter(c => c.key === activeCategory && grouped[c.key]?.length);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Produkty i urządzenia</h1>
        <Button className="gap-2" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Dodaj produkt
        </Button>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-muted/50 rounded-lg">
        {CATEGORIES.map(cat => {
          const Icon = cat.icon;
          const count = cat.key === "all" ? products.length : (grouped[cat.key]?.length ?? 0);
          return (
            <button
              key={cat.key}
              onClick={() => setActiveCategory(cat.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                activeCategory === cat.key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {cat.label}
              {count > 0 && <Badge variant="secondary" className="text-[10px] h-4 px-1 ml-0.5">{count}</Badge>}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Szukaj produktu..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* Products grouped by category */}
      {categoriesToShow.length === 0 && (
        <Card className="border-border/50">
          <CardContent className="py-8 text-center text-muted-foreground">
            <Package className="mx-auto mb-2 h-8 w-8" />
            Brak produktów w tej kategorii.
          </CardContent>
        </Card>
      )}

      {categoriesToShow.map(cat => (
        <Card key={cat.key} className="border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold uppercase tracking-wider text-primary flex items-center gap-2">
              <cat.icon className="h-4 w-4" />
              {cat.label}
              <Badge variant="outline" className="text-[10px]">{grouped[cat.key]?.length ?? 0}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nazwa</TableHead>
                  <TableHead>Marka</TableHead>
                  <TableHead>Moc / Wydajność</TableHead>
                  <TableHead>Typ</TableHead>
                  <TableHead>Cena domyślna</TableHead>
                  <TableHead className="w-[80px]">Akcje</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(grouped[cat.key] ?? []).map(p => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div>
                        <span className="font-medium">{p.name}</span>
                        {p.description && (
                          <div className="text-[10px] text-muted-foreground mt-0.5 max-w-xs truncate">{p.description}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {p.brand ? <Badge variant="outline" className="text-[10px] px-1.5 py-0">{p.brand}</Badge> : "—"}
                    </TableCell>
                    <TableCell>
                      {p.power ? <span className="font-medium text-primary">{p.power}</span> : "—"}
                    </TableCell>
                    <TableCell><Badge variant="secondary" className="text-[10px] px-1.5 py-0">{TYPE_LABELS[p.type] ?? p.type}</Badge></TableCell>
                    <TableCell>{p.default_price ? `${Number(p.default_price).toLocaleString("pl-PL")} PLN` : "—"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-0.5">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => openEdit(p)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        {deleteConfirm === p.id ? (
                          <Button variant="destructive" size="sm" className="h-6 text-[10px] px-2" onClick={() => handleDelete(p.id)}>
                            Potwierdź
                          </Button>
                        ) : (
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => setDeleteConfirm(p.id)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}

      {/* Create/Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditingProduct(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Edytuj produkt" : "Nowy produkt / urządzenie"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label>Nazwa *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Kategoria</Label>
                <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.filter(c => c.key !== "all").map(c => (
                      <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Typ</Label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="product">Produkt</SelectItem>
                    <SelectItem value="service">Usługa</SelectItem>
                    <SelectItem value="complex">Usługa kompleksowa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Marka</Label>
                <Input value={form.brand} onChange={e => setForm(f => ({ ...f, brand: e.target.value }))} placeholder="np. Mitsubishi" />
              </div>
              <div className="space-y-1">
                <Label>Moc / Wydajność</Label>
                <Input value={form.power} onChange={e => setForm(f => ({ ...f, power: e.target.value }))} placeholder="np. 6-14 kW" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Cena domyślna (PLN)</Label>
              <Input type="number" value={form.default_price} onChange={e => setForm(f => ({ ...f, default_price: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Opis</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <Button type="submit" className="w-full">{editingProduct ? "Zapisz zmiany" : "Dodaj produkt"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
