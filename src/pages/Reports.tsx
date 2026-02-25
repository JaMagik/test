import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, TrendingUp, Users, Wrench } from "lucide-react";

export default function Reports() {
  const [stats, setStats] = useState({
    totalDeals: 0,
    wonDeals: 0,
    lostDeals: 0,
    totalValue: 0,
    wonValue: 0,
    totalClients: 0,
    openTickets: 0,
  });

  useEffect(() => {
    const load = async () => {
      const [deals, clients, tickets] = await Promise.all([
        supabase.from("deals").select("stage, value"),
        supabase.from("clients").select("id", { count: "exact", head: true }),
        supabase.from("service_tickets").select("id", { count: "exact", head: true }).not("status", "in", '("resolved","closed")'),
      ]);

      const allDeals = deals.data ?? [];
      const won = allDeals.filter(d => d.stage === "won");
      const lost = allDeals.filter(d => d.stage === "lost");

      setStats({
        totalDeals: allDeals.length,
        wonDeals: won.length,
        lostDeals: lost.length,
        totalValue: allDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0),
        wonValue: won.reduce((sum, d) => sum + (Number(d.value) || 0), 0),
        totalClients: clients.count ?? 0,
        openTickets: tickets.count ?? 0,
      });
    };
    load();
  }, []);

  const conversionRate = stats.totalDeals > 0 ? ((stats.wonDeals / stats.totalDeals) * 100).toFixed(1) : "0";

  const cards = [
    { title: "Wszystkie szanse", value: stats.totalDeals, icon: TrendingUp, iconClass: "text-primary", bgClass: "bg-primary/10" },
    { title: "Wygrane", value: stats.wonDeals, icon: TrendingUp, iconClass: "text-success", bgClass: "bg-success/10" },
    { title: "Przegrane", value: stats.lostDeals, icon: TrendingUp, iconClass: "text-destructive", bgClass: "bg-destructive/10" },
    { title: "Konwersja", value: `${conversionRate}%`, icon: BarChart3, iconClass: "text-info", bgClass: "bg-info/10" },
    { title: "Wartość pipeline", value: `${stats.totalValue.toLocaleString("pl-PL")} PLN`, icon: TrendingUp, iconClass: "text-warning", bgClass: "bg-warning/10" },
    { title: "Wartość wygranych", value: `${stats.wonValue.toLocaleString("pl-PL")} PLN`, icon: TrendingUp, iconClass: "text-success", bgClass: "bg-success/10" },
    { title: "Klienci", value: stats.totalClients, icon: Users, iconClass: "text-chart-4", bgClass: "bg-chart-4/10" },
    { title: "Otwarte zgłoszenia", value: stats.openTickets, icon: Wrench, iconClass: "text-destructive", bgClass: "bg-destructive/10" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Raporty</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ title, value, icon: Icon, iconClass, bgClass }) => (
          <Card key={title} className="border-border/50">
            <CardContent className="flex items-center gap-4 p-5">
              <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${bgClass}`}>
                <Icon className={`h-6 w-6 ${iconClass}`} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{title}</p>
                <p className="text-xl font-bold">{value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
