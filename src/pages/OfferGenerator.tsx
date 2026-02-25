import { useEffect, useState, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { logDealEvent } from "@/utils/dealEventLogger";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus, Trash2, Eye, Save } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import OfferPreview from "@/components/offers/OfferPreview";

// ─── Types ───
interface TemplateItem {
  name: string;
  description: string;
  unit: string;
  qty: number;
  condition?: string;
}
interface OptionalItem {
  name: string;
  description: string;
  unit: string;
  price: number;
}
interface ModelOption {
  label: string;
  value: string;
  unit_ext?: string;
  unit_int?: string;
}
interface Template {
  id: string;
  name: string;
  category: string;
  description: string;
  options: {
    device_category?: string;
    models?: ModelOption[];
    cwu_options?: { label: string; value: string }[];
    buffer_options?: { label: string; value: string }[];
    pdf_key?: string;
  };
  items_template: TemplateItem[];
  optional_items: OptionalItem[];
}
interface OfferItem {
  lp: number;
  name: string;
  description: string;
  unit: string;
  qty: number;
}
interface Product {
  id: string;
  name: string;
  category: string;
  brand: string | null;
  power: string | null;
  type: string;
  default_price: number | null;
}

// ─── Category tabs config (matching GitHub app) ───
const CATEGORY_TABS = [
  { key: "heat-pump", label: "POMPY CIEPŁA" },
  { key: "boiler", label: "PIECE" },
  { key: "ac", label: "KLIMATYZACJA" },
  { key: "pv", label: "FOTOWOLTAIKA" },
  { key: "hrv", label: "REKUPERACJA" },
  { key: "insulation", label: "ELEWACJE" },
  { key: "radiators", label: "GRZEJNIKI" },
  { key: "windows", label: "OKNA NEST" },
  { key: "doors", label: "DRZWI" },
  { key: "garage-doors", label: "BRAMY GARAŻOWE" },
];

export default function OfferGenerator() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dealId = searchParams.get("deal_id");

  // Templates & Products
  const [templates, setTemplates] = useState<Template[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeCategory, setActiveCategory] = useState("heat-pump");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

  // Device config (for template-based categories)
  const [selectedModel, setSelectedModel] = useState("");
  const [selectedCwu, setSelectedCwu] = useState("");
  const [selectedBuffer, setSelectedBuffer] = useState("");

  // PV-specific state
  const [pvPanelId, setPvPanelId] = useState("");
  const [pvPowerInput, setPvPowerInput] = useState("");
  const [pvPanelCount, setPvPanelCount] = useState(0);
  const [pvInstallType, setPvInstallType] = useState("dach");
  const [pvIncludeInverter, setPvIncludeInverter] = useState(false);
  const [pvInverterId, setPvInverterId] = useState("");
  const [pvInverterQty, setPvInverterQty] = useState(1);
  const [pvIncludeStorage, setPvIncludeStorage] = useState(false);
  const [pvStorageId, setPvStorageId] = useState("");
  const [pvStorageModules, setPvStorageModules] = useState(1);

  // AC-specific state
  const [acSeriesKey, setAcSeriesKey] = useState("");
  const [acModelId, setAcModelId] = useState("");

  // HRV-specific state
  const [hrvDeviceId, setHrvDeviceId] = useState("");
  const [hrvSurfaceArea, setHrvSurfaceArea] = useState("100");

  // Client data
  const [clientName, setClientName] = useState("");
  const [investCity, setInvestCity] = useState("");
  const [investStreet, setInvestStreet] = useState("");
  const [investPostalCode, setInvestPostalCode] = useState("");
  const [investTown, setInvestTown] = useState("");

  // Offer metadata
  const [advisorName, setAdvisorName] = useState("");
  const [advisors, setAdvisors] = useState<{ id: string; name: string }[]>([]);
  const [finalPrice, setFinalPrice] = useState("");
  const [vatRate, setVatRate] = useState("8");
  const [showPriceNet, setShowPriceNet] = useState(false);
  const [includePrice, setIncludePrice] = useState(true);
  const [validityDays, setValidityDays] = useState("14");

  // Generated items
  const [offerItems, setOfferItems] = useState<OfferItem[]>([]);
  const [selectedOptionals, setSelectedOptionals] = useState<Set<number>>(new Set());

  // Preview & save
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  // Deals
  const [deals, setDeals] = useState<any[]>([]);
  const [selectedDealId, setSelectedDealId] = useState(dealId || "");

  // ─── Computed: filter templates & products by active category ───
  const categoryTemplates = useMemo(
    () => templates.filter(t => (t.options as any)?.device_category === activeCategory),
    [templates, activeCategory]
  );

  const pvPanels = useMemo(() => products.filter(p => p.category === "pv" && p.type === "panel"), [products]);
  const pvInverters = useMemo(() => products.filter(p => p.category === "pv" && p.type === "inverter"), [products]);
  const pvStorages = useMemo(() => products.filter(p => p.category === "pv" && p.type === "storage"), [products]);

  // AC: group by brand+series (parent products with range power like "2.5-5 kW")
  const acSeries = useMemo(() => {
    const series = products.filter(p => p.category === "ac" && p.power?.includes("-"));
    return series;
  }, [products]);
  const acModels = useMemo(() => {
    if (!acSeriesKey) return [];
    const series = acSeries.find(s => s.id === acSeriesKey);
    if (!series) return [];
    // Find individual models matching this series name prefix
    return products.filter(p =>
      p.category === "ac" &&
      !p.power?.includes("-") &&
      p.name.startsWith(series.name.split(" ").slice(0, 2).join(" "))
    );
  }, [products, acSeriesKey, acSeries]);

  const hrvDevices = useMemo(() => products.filter(p => p.category === "hrv"), [products]);

  // Determine if this category uses templates or products directly
  const isTemplateBased = ["heat-pump", "boiler"].includes(activeCategory);
  const isPV = activeCategory === "pv";
  const isAC = activeCategory === "ac";
  const isHRV = activeCategory === "hrv";
  const isSimpleCategory = ["insulation", "radiators", "windows", "doors", "garage-doors"].includes(activeCategory);

  useEffect(() => {
    loadTemplates();
    loadProducts();
    loadAdvisors();
    loadDeals();
  }, []);

  useEffect(() => {
    if (selectedDealId && deals.length > 0) loadDealData(selectedDealId);
  }, [selectedDealId, deals]);

  // Auto-select first template when category changes (for template-based)
  useEffect(() => {
    if (isTemplateBased && categoryTemplates.length > 0) {
      setSelectedTemplateId(categoryTemplates[0].id);
    } else if (!isTemplateBased) {
      // For simple categories, auto-select the single template if exists
      if (categoryTemplates.length > 0) {
        setSelectedTemplateId(categoryTemplates[0].id);
      } else {
        setSelectedTemplateId("");
      }
    }
    setSelectedModel("");
    setSelectedCwu("");
    setSelectedBuffer("");
    setOfferItems([]);
    setSelectedOptionals(new Set());
  }, [activeCategory, categoryTemplates.length]);

  // Auto-select first model when template changes (template-based)
  useEffect(() => {
    if (selectedTemplate && isTemplateBased) {
      const models = selectedTemplate.options.models ?? [];
      if (models.length > 0) setSelectedModel(models[0].value);
      const cwuOpts = selectedTemplate.options.cwu_options ?? [];
      if (cwuOpts.length > 0) setSelectedCwu(cwuOpts[0].value);
      const bufOpts = selectedTemplate.options.buffer_options ?? [];
      if (bufOpts.length > 0) setSelectedBuffer(bufOpts[0].value);
    }
  }, [selectedTemplateId]);

  // Generate items for template-based categories
  useEffect(() => {
    if (selectedTemplate && isTemplateBased) {
      generateTemplateItems();
    }
  }, [selectedTemplateId, selectedModel, selectedCwu, selectedBuffer]);

  // PV auto-calculate panel count
  useEffect(() => {
    if (isPV && pvPanelId && pvPowerInput) {
      const panel = pvPanels.find(p => p.id === pvPanelId);
      if (panel?.power) {
        const panelWp = parseInt(panel.power);
        if (panelWp > 0) {
          const totalWp = parseFloat(pvPowerInput) * 1000;
          setPvPanelCount(Math.ceil(totalWp / panelWp));
        }
      }
    }
  }, [pvPowerInput, pvPanelId, pvPanels]);

  // Auto-select first PV panel
  useEffect(() => {
    if (isPV && pvPanels.length > 0 && !pvPanelId) setPvPanelId(pvPanels[0].id);
    if (isPV && pvInverters.length > 0 && !pvInverterId) setPvInverterId(pvInverters[0].id);
    if (isPV && pvStorages.length > 0 && !pvStorageId) setPvStorageId(pvStorages[0].id);
  }, [isPV, pvPanels, pvInverters, pvStorages]);

  // Auto-select first AC series
  useEffect(() => {
    if (isAC && acSeries.length > 0 && !acSeriesKey) setAcSeriesKey(acSeries[0].id);
  }, [isAC, acSeries]);

  useEffect(() => {
    if (isAC && acModels.length > 0) setAcModelId(acModels[0].id);
  }, [acModels]);

  // Auto-select first HRV device
  useEffect(() => {
    if (isHRV && hrvDevices.length > 0 && !hrvDeviceId) setHrvDeviceId(hrvDevices[0].id);
  }, [isHRV, hrvDevices]);

  // ─── Data loading ───
  const loadTemplates = async () => {
    const { data } = await supabase.from("offer_templates").select("*").eq("is_active", true).order("sort_order");
    setTemplates((data as any) ?? []);
  };

  const loadProducts = async () => {
    const { data } = await supabase.from("products").select("id, name, category, brand, power, type, default_price").eq("is_active", true).order("sort_order").order("name");
    setProducts((data as any) ?? []);
  };

  const loadAdvisors = async () => {
    const { data } = await supabase.from("profiles").select("user_id, full_name");
    setAdvisors((data ?? []).map((p: any) => ({ id: p.user_id, name: p.full_name })));
    if (user) {
      const cur = (data ?? []).find((p: any) => p.user_id === user.id);
      if (cur) setAdvisorName(cur.full_name);
    }
  };

  const loadDeals = async () => {
    const { data } = await supabase.from("deals").select("id, title, client_id, clients(name, address, city, postal_code)").order("created_at", { ascending: false }).limit(50);
    setDeals((data as any) ?? []);
  };

  const loadDealData = (dId: string) => {
    const deal = deals.find((d: any) => d.id === dId);
    if (deal?.clients) {
      setClientName(deal.clients.name ?? "");
      setInvestStreet(deal.clients.address ?? "");
      setInvestTown(deal.clients.city ?? "");
      setInvestPostalCode(deal.clients.postal_code ?? "");
    }
  };

  // ─── Generate items from template (heat-pump/boiler) ───
  const generateTemplateItems = () => {
    if (!selectedTemplate) return;
    const model = selectedTemplate.options.models?.find(m => m.value === selectedModel);
    const cwuOption = selectedTemplate.options.cwu_options?.find(c => c.value === selectedCwu);
    const bufferOption = selectedTemplate.options.buffer_options?.find(b => b.value === selectedBuffer);

    const items: OfferItem[] = [];
    let lp = 1;

    for (const tmpl of selectedTemplate.items_template) {
      if (tmpl.condition) {
        const conditions = tmpl.condition.split(",");
        let pass = true;
        for (const cond of conditions) {
          if (cond.includes("!=")) {
            const [field, val] = cond.split("!=");
            const fieldVal = field === "cwu" ? selectedCwu : field === "buffer" ? selectedBuffer : "";
            if (fieldVal === val) { pass = false; break; }
          } else if (cond.includes("=")) {
            const [field, val] = cond.split("=");
            const fieldVal = field === "cwu" ? selectedCwu : field === "buffer" ? selectedBuffer : "";
            if (fieldVal !== val) { pass = false; break; }
          }
        }
        if (!pass) continue;
      }

      let name = tmpl.name
        .replace(/{model_power}/g, model?.label ?? selectedModel ?? "")
        .replace(/{unit_ext}/g, model?.unit_ext ?? "")
        .replace(/{unit_int}/g, model?.unit_int ?? "")
        .replace(/{cwu_label}/g, cwuOption?.label ?? "")
        .replace(/{buffer_label}/g, bufferOption?.label ?? "");

      let desc = tmpl.description
        .replace(/{model_power}/g, model?.label ?? selectedModel ?? "")
        .replace(/{unit_ext}/g, model?.unit_ext ?? "")
        .replace(/{unit_int}/g, model?.unit_int ?? "")
        .replace(/{cwu_label}/g, cwuOption?.label ?? "")
        .replace(/{buffer_label}/g, bufferOption?.label ?? "");

      items.push({ lp, name, description: desc, unit: tmpl.unit, qty: tmpl.qty });
      lp++;
    }
    setOfferItems(items);
  };

  // ─── Item management ───
  const addCustomItem = () => {
    const maxLp = offerItems.length > 0 ? Math.max(...offerItems.map(i => i.lp)) : 0;
    setOfferItems([...offerItems, { lp: maxLp + 1, name: "", description: "", unit: "szt.", qty: 1 }]);
  };

  const updateItem = (idx: number, field: keyof OfferItem, value: any) => {
    const updated = [...offerItems];
    (updated[idx] as any)[field] = value;
    setOfferItems(updated);
  };

  const removeItem = (idx: number) => {
    setOfferItems(offerItems.filter((_, i) => i !== idx).map((item, i) => ({ ...item, lp: i + 1 })));
  };

  const toggleOptional = (idx: number) => {
    const newSet = new Set(selectedOptionals);
    if (newSet.has(idx)) newSet.delete(idx); else newSet.add(idx);
    setSelectedOptionals(newSet);
  };

  // ─── Price formatting ───
  const formatPrice = (val: string) => {
    if (!val) return "";
    const clean = val.replace(/[^0-9,.]/g, "").replace(",", ".");
    const parts = clean.split(".");
    const integer = Number(parts[0] || 0).toLocaleString("pl-PL");
    if (parts.length > 1) return `${integer},${parts[1].slice(0, 2)}`;
    if (val.endsWith(",") || val.endsWith(".")) return `${integer},`;
    return integer;
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^0-9,.]/g, "").replace(/\s/g, "").replace(",", ".");
    setFinalPrice(raw);
  };

  // ─── Offer helpers ───
  const offerNumber = () => {
    const now = new Date();
    const initials = advisorName.split(" ").map(w => w[0]?.toUpperCase() ?? "").join("");
    return `${initials}/PC/${(now.getMonth() + 1).toString().padStart(2, "0")}/${now.getDate().toString().padStart(2, "0")}`;
  };

  const investmentAddress = () => {
    return [investStreet, investTown ? `${investPostalCode} ${investTown}`.trim() : ""].filter(Boolean).join(", ");
  };

  const getDeviceInfo = () => {
    if (isPV) {
      const panel = pvPanels.find(p => p.id === pvPanelId);
      return { deviceType: "Fotowoltaika", model: panel?.name ?? "" };
    }
    if (isAC) {
      const series = acSeries.find(s => s.id === acSeriesKey);
      const model = products.find(p => p.id === acModelId);
      return { deviceType: series?.name ?? "Klimatyzacja", model: model?.name ?? "" };
    }
    if (isHRV) {
      const device = hrvDevices.find(d => d.id === hrvDeviceId);
      return { deviceType: "Rekuperacja", model: device?.name ?? "" };
    }
    return {
      deviceType: (selectedTemplate?.options as any)?.pdf_key ?? selectedTemplate?.name ?? "",
      model: selectedModel,
    };
  };

  const getOfferData = () => {
    const { deviceType, model } = getDeviceInfo();
    return {
      clientName,
      investmentAddress: investmentAddress(),
      advisorName,
      offerNumber: offerNumber(),
      date: new Date().toLocaleDateString("pl-PL"),
      finalPrice: finalPrice ? Number(finalPrice) : null,
      showPriceNet,
      includePrice,
      validityDays: Number(validityDays),
      items: offerItems,
      optionalItems: (selectedTemplate?.optional_items ?? []).filter((_, i) => selectedOptionals.has(i)),
      templateName: selectedTemplate?.name ?? deviceType,
      category: selectedTemplate?.category ?? "energy",
      deviceType,
      model,
    };
  };

  // ─── Save ───
  const handleSave = async () => {
    if (!selectedDealId) {
      toast({ title: "Wybierz transakcję", description: "Oferta musi być powiązana z transakcją.", variant: "destructive" });
      return;
    }
    setSaving(true);

    const { data: existing } = await supabase
      .from("offers")
      .select("version")
      .eq("deal_id", selectedDealId)
      .order("version", { ascending: false })
      .limit(1);
    const nextVersion = (existing && existing.length > 0 ? existing[0].version : 0) + 1;

    const price = finalPrice ? Number(finalPrice) : null;
    const vat = parseFloat(vatRate) / 100;
    const netPrice = showPriceNet ? price : (price ? price / (1 + vat) : null);
    const grossPrice = showPriceNet ? (price ? price * (1 + vat) : null) : price;
    const { deviceType } = getDeviceInfo();

    const { error } = await supabase.from("offers").insert({
      deal_id: selectedDealId,
      version: nextVersion,
      title: `${deviceType} – ${clientName}`,
      items: offerItems as any,
      total_net: netPrice ? Math.round(netPrice * 100) / 100 : null,
      total_gross: grossPrice ? Math.round(grossPrice * 100) / 100 : null,
      template_id: selectedTemplateId || null,
      client_name: clientName,
      investment_address: investmentAddress(),
      advisor_name: advisorName,
      offer_number: offerNumber(),
      show_price_net: showPriceNet,
      include_price: includePrice,
      device_config: { model: selectedModel, cwu: selectedCwu, buffer: selectedBuffer, vatRate, activeCategory } as any,
      optional_items_selected: Array.from(selectedOptionals) as any,
      validity_days: Number(validityDays),
      created_by: user?.id,
    } as any);

    setSaving(false);
    if (error) {
      toast({ title: "Błąd", description: error.message, variant: "destructive" });
    } else {
      await logDealEvent({ dealId: selectedDealId, eventType: "offer_created", description: `Wersja ${nextVersion}`, userId: user?.id });
      toast({ title: "Oferta zapisana" });
      navigate("/offers");
    }
  };

  // ─── Preview mode ───
  if (showPreview) {
    return <OfferPreview data={getOfferData()} onBack={() => setShowPreview(false)} />;
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/offers")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold text-primary">Generator Ofert KAMAN</h1>
      </div>

      {/* Category tabs - matching GitHub app style */}
      <div className="flex flex-wrap gap-1 p-1 bg-muted/50 rounded-lg">
        {CATEGORY_TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveCategory(tab.key)}
            className={`px-3 py-1.5 rounded-md text-[11px] font-bold tracking-wide transition-all ${
              activeCategory === tab.key
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Deal linking */}
      <Card className="border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider">Powiązanie z transakcją</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={selectedDealId} onValueChange={(v) => setSelectedDealId(v)}>
            <SelectTrigger><SelectValue placeholder="Wybierz transakcję..." /></SelectTrigger>
            <SelectContent>
              {deals.map((d: any) => (
                <SelectItem key={d.id} value={d.id}>{d.title} – {d.clients?.name ?? ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Client data */}
      <Card className="border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider">Imię i Nazwisko Klienta</CardTitle>
        </CardHeader>
        <CardContent>
          <Input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Podaj imię i nazwisko" />
        </CardContent>
      </Card>

      {/* Investment data & advisor */}
      <Card className="border-border/50">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm text-primary uppercase tracking-wider font-bold">Dane inwestycji i doradcy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Miejscowość</label>
              <Input value={investCity} onChange={e => setInvestCity(e.target.value)} placeholder="np. Kraków" className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Ulica i numer</label>
              <Input value={investStreet} onChange={e => setInvestStreet(e.target.value)} placeholder="np. ul. Przykładowa 12" className="mt-1" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Kod pocztowy</label>
              <Input value={investPostalCode} onChange={e => setInvestPostalCode(e.target.value)} placeholder="np. 30-001" className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Miasto</label>
              <Input value={investTown} onChange={e => setInvestTown(e.target.value)} placeholder="np. Kraków" className="mt-1" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Ofertę sporządził</label>
            <Select value={advisorName} onValueChange={setAdvisorName}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz doradcę..." /></SelectTrigger>
              <SelectContent>
                {advisors.map(a => (
                  <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Price & VAT */}
      <Card className="border-border/50">
        <CardContent className="pt-6 space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Cena Końcowa (PLN)</label>
            <Input
              value={formatPrice(finalPrice)}
              onChange={handlePriceChange}
              placeholder="Podaj cenę"
              className="mt-1 text-lg font-semibold"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Stawka VAT</label>
            <Select value={vatRate} onValueChange={setVatRate}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="8">8%</SelectItem>
                <SelectItem value="23">23%</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={showPriceNet} onCheckedChange={v => setShowPriceNet(!!v)} />
              Pokaż cenę jako netto
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox checked={includePrice} onCheckedChange={v => setIncludePrice(!!v)} />
              Dołącz cenę do oferty
            </label>
          </div>
        </CardContent>
      </Card>

      {/* ═══════════════════════════════════════════════
          CATEGORY-SPECIFIC DEVICE CONFIGURATION
          ═══════════════════════════════════════════════ */}

      {/* ── HEAT PUMP / BOILER: Template-based ── */}
      {isTemplateBased && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-primary uppercase tracking-wider font-bold">
              Typ Urządzenia / Oferty
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedTemplateId} onValueChange={v => {
              setSelectedTemplateId(v);
              setSelectedModel("");
              setSelectedCwu("");
              setSelectedBuffer("");
            }}>
              <SelectTrigger><SelectValue placeholder="Wybierz typ urządzenia..." /></SelectTrigger>
              <SelectContent>
                {categoryTemplates.map(t => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedTemplate && (selectedTemplate.options.models?.length ?? 0) > 0 && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Model (Moc)</label>
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz model..." /></SelectTrigger>
                  <SelectContent>
                    {selectedTemplate.options.models?.map(m => (
                      <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedTemplate && (selectedTemplate.options.cwu_options?.length ?? 0) > 0 && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Pojemność zasobnika CWU</label>
                <Select value={selectedCwu} onValueChange={setSelectedCwu}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz zasobnik CWU..." /></SelectTrigger>
                  <SelectContent>
                    {selectedTemplate.options.cwu_options?.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedTemplate && (selectedTemplate.options.buffer_options?.length ?? 0) > 0 && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Bufor / Sprzęgło</label>
                <Select value={selectedBuffer} onValueChange={setSelectedBuffer}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz bufor..." /></SelectTrigger>
                  <SelectContent>
                    {selectedTemplate.options.buffer_options?.map(b => (
                      <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── FOTOWOLTAIKA: Panel + Inverter + Storage from products ── */}
      {isPV && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-primary uppercase tracking-wider font-bold">
              Konfiguracja Fotowoltaiki
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Installation type */}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Typ instalacji</label>
              <Select value={pvInstallType} onValueChange={setPvInstallType}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="dach">Montaż na dachu</SelectItem>
                  <SelectItem value="grunt">Montaż na gruncie</SelectItem>
                  <SelectItem value="only-storage">Modernizacja o magazyn energii</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Panel selection */}
            {pvInstallType !== "only-storage" && (
              <>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">Typ paneli</label>
                  <Select value={pvPanelId} onValueChange={setPvPanelId}>
                    <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz panel..." /></SelectTrigger>
                    <SelectContent>
                      {pvPanels.map(p => (
                        <SelectItem key={p.id} value={p.id}>{p.name} {p.power ? `(${p.power})` : ""}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Moc instalacji (kWp)</label>
                    <Input
                      type="number"
                      step="0.1"
                      value={pvPowerInput}
                      onChange={e => setPvPowerInput(e.target.value)}
                      placeholder="np. 10"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Liczba paneli</label>
                    <Input
                      type="number"
                      value={pvPanelCount}
                      onChange={e => setPvPanelCount(Number(e.target.value))}
                      className="mt-1"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Inverter */}
            <div className="rounded-lg border border-border/50 p-3 space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <Checkbox checked={pvIncludeInverter} onCheckedChange={v => setPvIncludeInverter(!!v)} />
                Uwzględnij falownik
              </label>
              {pvIncludeInverter && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Falownik</label>
                    <Select value={pvInverterId} onValueChange={setPvInverterId}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {pvInverters.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Ilość</label>
                    <Input type="number" min={1} value={pvInverterQty} onChange={e => setPvInverterQty(Number(e.target.value) || 1)} className="mt-1" />
                  </div>
                </div>
              )}
            </div>

            {/* Storage */}
            <div className="rounded-lg border border-border/50 p-3 space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <Checkbox checked={pvIncludeStorage} onCheckedChange={v => setPvIncludeStorage(!!v)} />
                Uwzględnij magazyn energii
              </label>
              {pvIncludeStorage && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Magazyn energii</label>
                    <Select value={pvStorageId} onValueChange={setPvStorageId}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {pvStorages.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name} {p.power ? `(${p.power})` : ""}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Liczba modułów</label>
                    <Input type="number" min={1} value={pvStorageModules} onChange={e => setPvStorageModules(Number(e.target.value) || 1)} className="mt-1" />
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── KLIMATYZACJA: Series → Model from products ── */}
      {isAC && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-primary uppercase tracking-wider font-bold">
              Konfiguracja Klimatyzacji
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Seria / Producent</label>
              <Select value={acSeriesKey} onValueChange={v => { setAcSeriesKey(v); setAcModelId(""); }}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz serię..." /></SelectTrigger>
                <SelectContent>
                  {acSeries.map(s => (
                    <SelectItem key={s.id} value={s.id}>{s.name} ({s.power})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Model / Moc</label>
              <Select value={acModelId} onValueChange={setAcModelId}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz model..." /></SelectTrigger>
                <SelectContent>
                  {acModels.length > 0 ? acModels.map(m => (
                    <SelectItem key={m.id} value={m.id}>{m.name} {m.power ? `(${m.power})` : ""}</SelectItem>
                  )) : (
                    <SelectItem value="" disabled>Brak dostępnych modeli</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── REKUPERACJA: Device from products + surface area ── */}
      {isHRV && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-primary uppercase tracking-wider font-bold">
              Konfiguracja Rekuperacji
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Powierzchnia budynku (m²)</label>
              <Input
                type="number"
                value={hrvSurfaceArea}
                onChange={e => setHrvSurfaceArea(e.target.value)}
                placeholder="np. 150"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Rekuperator</label>
              <Select value={hrvDeviceId} onValueChange={setHrvDeviceId}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Wybierz rekuperator..." /></SelectTrigger>
                <SelectContent>
                  {hrvDevices.map(d => (
                    <SelectItem key={d.id} value={d.id}>{d.name} {d.power ? `(${d.power})` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Simple categories (insulation, radiators, windows, doors, garage-doors) ── */}
      {isSimpleCategory && categoryTemplates.length > 0 && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-primary uppercase tracking-wider font-bold">
              Konfiguracja oferty – {CATEGORY_TABS.find(t => t.key === activeCategory)?.label}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {categoryTemplates.length > 1 && (
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger><SelectValue placeholder="Wybierz szablon..." /></SelectTrigger>
                <SelectContent>
                  {categoryTemplates.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {categoryTemplates.length === 1 && (
              <div className="text-sm font-medium text-foreground">{categoryTemplates[0].name}</div>
            )}
          </CardContent>
        </Card>
      )}

      {isSimpleCategory && categoryTemplates.length === 0 && (
        <Card className="border-border/50">
          <CardContent className="py-8 text-center text-muted-foreground">
            Brak szablonów dla tej kategorii. Dodaj pozycje ręcznie poniżej.
          </CardContent>
        </Card>
      )}

      {/* Generated items */}
      <Card className="border-border/50">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider">Pozycje oferty ({offerItems.length})</CardTitle>
            <Button variant="outline" size="sm" className="gap-1" onClick={addCustomItem}>
              <Plus className="h-3.5 w-3.5" /> Dodaj pozycję
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {offerItems.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-4">
              Brak pozycji. Wybierz konfigurację urządzenia lub dodaj pozycje ręcznie.
            </div>
          )}
          {offerItems.map((item, idx) => (
            <div key={idx} className="flex items-start gap-2 rounded-lg border border-border/50 p-3">
              <span className="text-xs font-bold text-muted-foreground mt-1 w-6 shrink-0">{item.lp}.</span>
              <div className="flex-1 space-y-1">
                <Input
                  value={item.name}
                  onChange={e => updateItem(idx, "name", e.target.value)}
                  className="text-sm font-medium h-8"
                  placeholder="Nazwa pozycji"
                />
                <Input
                  value={item.description}
                  onChange={e => updateItem(idx, "description", e.target.value)}
                  className="text-xs text-muted-foreground h-7"
                  placeholder="Opis"
                />
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Input
                  value={item.qty}
                  onChange={e => updateItem(idx, "qty", Number(e.target.value) || 1)}
                  className="w-14 text-center text-xs h-8"
                  type="number"
                  min={1}
                />
                <span className="text-xs text-muted-foreground w-8">{item.unit}</span>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeItem(idx)}>
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Optional items */}
      {selectedTemplate && selectedTemplate.optional_items.length > 0 && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider">Wyposażenie uzupełniające (opcjonalnie)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {selectedTemplate.optional_items.map((opt, idx) => (
              <label key={idx} className="flex items-start gap-3 rounded-lg border border-border/50 p-3 cursor-pointer hover:bg-muted/30 transition-colors">
                <Checkbox
                  checked={selectedOptionals.has(idx)}
                  onCheckedChange={() => toggleOptional(idx)}
                  className="mt-0.5"
                />
                <div className="flex-1">
                  <div className="text-sm font-medium">{opt.name}</div>
                  <div className="text-xs text-muted-foreground">{opt.description}</div>
                </div>
                <span className="text-sm font-semibold text-primary shrink-0">{opt.price.toLocaleString("pl-PL")} zł</span>
              </label>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3 pb-8">
        <Button onClick={() => setShowPreview(true)} variant="outline" className="gap-2 flex-1">
          <Eye className="h-4 w-4" /> Podgląd oferty
        </Button>
        <Button onClick={handleSave} disabled={saving} className="gap-2 flex-1">
          <Save className="h-4 w-4" /> {saving ? "Zapisuję..." : "Zapisz ofertę"}
        </Button>
      </div>
    </div>
  );
}
