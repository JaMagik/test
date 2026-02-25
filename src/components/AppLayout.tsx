import { useState } from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  Users,
  TrendingUp,
  FolderKanban,
  Wrench,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  FileText,
  Package,
  CheckSquare,
  BarChart3,
  Bell,
  Calendar,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import logoKaman from "@/assets/logo-kaman.png";

const navItems = [
  { to: "/", icon: LayoutDashboard, label: "Panel", color: "text-primary" },
  { to: "/pipeline", icon: TrendingUp, label: "Sprzedaż", color: "text-info" },
  { to: "/clients", icon: Users, label: "Klienci", color: "text-chart-4" },
  { to: "/offers", icon: FileText, label: "Oferty", color: "text-warning" },
  { to: "/products", icon: Package, label: "Produkty", color: "text-success" },
  { to: "/projects", icon: FolderKanban, label: "Projekty", color: "text-chart-3" },
  { to: "/service", icon: Wrench, label: "Serwis", color: "text-destructive" },
  { to: "/activities", icon: CheckSquare, label: "Działania", color: "text-info" },
  { to: "/reports", icon: BarChart3, label: "Raporty", color: "text-chart-4" },
  { to: "/calendar", icon: Calendar, label: "Kalendarz", color: "text-warning" },
  { to: "/settings", icon: Settings, label: "Ustawienia", color: "text-muted-foreground" },
];

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[240px] flex flex-col bg-sidebar border-r border-sidebar-border transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <img src={logoKaman} alt="Grupa Kaman" className="h-5 w-auto object-contain" />
          <Button variant="ghost" size="icon" className="ml-auto lg:hidden text-sidebar-foreground h-8 w-8" onClick={() => setSidebarOpen(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 space-y-0.5 px-2.5 py-3 overflow-y-auto">
          {navItems.map(({ to, icon: Icon, label, color }) => {
            const active = location.pathname === to || (to !== "/" && location.pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <Icon className={cn("h-4 w-4", active ? color : "text-sidebar-muted")} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-border px-2.5 py-2">
          <button
            onClick={signOut}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-sidebar-muted hover:bg-sidebar-accent/50 hover:text-sidebar-foreground transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Wyloguj
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 items-center gap-3 border-b bg-card px-4 lg:px-6 shadow-sm">
          <Button variant="ghost" size="icon" className="lg:hidden h-8 w-8" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-4 w-4" />
          </Button>
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Szukaj klienta, adresu, telefonu..." className="pl-9 h-9 bg-background border-border text-sm" />
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Button variant="ghost" size="icon" className="relative h-8 w-8">
              <Bell className="h-4 w-4 text-muted-foreground" />
            </Button>
            <div className="hidden sm:flex items-center gap-2 text-sm pl-1.5 border-l border-border ml-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-[11px] font-bold">
                {user?.email?.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs text-muted-foreground max-w-[140px] truncate">{user?.email}</span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 md:p-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
