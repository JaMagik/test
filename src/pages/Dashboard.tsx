import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  CheckSquare,
  TrendingUp,
  FolderKanban,
  Wrench,
  ArrowRight,
  Plus,
  Users,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface Stats {
  myTasks: number;
  openDeals: number;
  activeProjects: number;
  openTickets: number;
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats>({ myTasks: 0, openDeals: 0, activeProjects: 0, openTickets: 0 });

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [tasks, deals, projects, tickets] = await Promise.all([
        supabase.from("tasks").select("id", { count: "exact", head: true }).eq("assigned_to", user.id).eq("is_completed", false),
        supabase.from("deals").select("id", { count: "exact", head: true }).not("stage", "in", '("won","lost")'),
        supabase.from("projects").select("id", { count: "exact", head: true }).not("stage", "eq", "completed"),
        supabase.from("service_tickets").select("id", { count: "exact", head: true }).not("status", "in", '("resolved","closed")'),
      ]);
      setStats({
        myTasks: tasks.count ?? 0,
        openDeals: deals.count ?? 0,
        activeProjects: projects.count ?? 0,
        openTickets: tickets.count ?? 0,
      });
    };
    load();
  }, [user]);

  const statCards = [
    { label: "Moje zadania", value: stats.myTasks, icon: CheckSquare, to: "/tasks", bgClass: "bg-primary/10", iconClass: "text-primary" },
    { label: "Otwarte szanse", value: stats.openDeals, icon: TrendingUp, to: "/pipeline", bgClass: "bg-success/10", iconClass: "text-success" },
    { label: "Aktywne projekty", value: stats.activeProjects, icon: FolderKanban, to: "/projects", bgClass: "bg-warning/10", iconClass: "text-warning" },
    { label: "Zgłoszenia serwisowe", value: stats.openTickets, icon: Wrench, to: "/service", bgClass: "bg-destructive/10", iconClass: "text-destructive" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Witaj w KAMAN 👋</h1>
        <p className="text-muted-foreground">Twój panel zarządzania instalacjami</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ label, value, icon: Icon, to, bgClass, iconClass }) => (
          <Link key={label} to={to}>
            <Card className="hover:shadow-lg transition-all hover:-translate-y-0.5 border-border/50">
              <CardContent className="flex items-center gap-4 p-5">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${bgClass}`}>
                  <Icon className={`h-6 w-6 ${iconClass}`} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{label}</p>
                  <p className="text-2xl font-bold">{value}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="border-border/50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Plus className="h-5 w-5 text-primary" />
            Szybkie akcje
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link to="/clients">
            <Button variant="outline" className="gap-2">
              <Users className="h-4 w-4 text-chart-4" /> Dodaj klienta
            </Button>
          </Link>
          <Link to="/pipeline">
            <Button variant="outline" className="gap-2">
              <TrendingUp className="h-4 w-4 text-success" /> Nowa transakcja
            </Button>
          </Link>
          <Link to="/offers">
            <Button variant="outline" className="gap-2">
              <FileText className="h-4 w-4 text-warning" /> Nowa oferta
            </Button>
          </Link>
          <Link to="/service">
            <Button variant="outline" className="gap-2">
              <Wrench className="h-4 w-4 text-destructive" /> Zgłoszenie serwisowe
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
