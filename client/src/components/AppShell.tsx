import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { trpc } from "@/_core/trpc";
import { cn } from "@/lib/utils";
import { setCurrency } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  Users,
  Wallet,
  CreditCard,
  UserCog,
  User,
  LogOut,
  Building2,
  CalendarDays,
  Settings,
} from "lucide-react";

const NAV = [
  { href: "/app", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { href: "/app/employees", label: "Employees", icon: Users, adminOnly: true },
  { href: "/app/payroll", label: "Payroll", icon: Wallet, adminOnly: true },
  { href: "/app/leaves", label: "Leaves", icon: CalendarDays, adminOnly: false },
  { href: "/app/subscription", label: "Subscription", icon: CreditCard, adminOnly: true },
  { href: "/app/team", label: "Team", icon: UserCog, adminOnly: true },
  { href: "/app/settings", label: "Settings", icon: Settings, adminOnly: true },
  { href: "/app/me", label: "My profile", icon: User, adminOnly: false },
];

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [location, navigate] = useLocation();
  const me = trpc.me.overview.useQuery();
  const isAdmin = me.data?.membership.role === "hr_admin";
  const companyName = me.data?.company.name ?? "Workspace";
  const logoKey = me.data?.company.logoKey ?? null;

  useEffect(() => {
    if (me.data?.company.currency) setCurrency(me.data.company.currency);
  }, [me.data?.company.currency]);

  async function onLogout() {
    await logout();
    navigate("/");
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto flex max-w-7xl">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border/70 bg-card/60 px-4 py-6 md:flex">
          <Link to="/app" className="mb-8 flex items-center gap-2 px-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">PeopleDesk</span>
          </Link>

          <div className="mb-6 flex items-center gap-2.5 rounded-lg border border-border/70 bg-background px-3 py-2.5">
            {logoKey ? (
              <img
                src={`/app-storage/${logoKey}`}
                alt=""
                className="h-8 w-8 shrink-0 rounded-md object-cover"
              />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
                <Building2 className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Workspace</p>
              <p className="truncate text-sm font-medium">{companyName}</p>
            </div>
          </div>

          <nav className="flex flex-1 flex-col gap-1">
            {NAV.filter((n) => !n.adminOnly || isAdmin).map((item) => {
              const active = location === item.href || (item.href !== "/app" && location.startsWith(item.href));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-border/70 pt-4">
            <p className="truncate px-2 text-xs text-muted-foreground">{user?.email}</p>
            <Button variant="ghost" size="sm" className="mt-2 w-full justify-start" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
              Log out
            </Button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-border/70 bg-card/60 px-4 py-3 md:hidden">
            <Link to="/app" className="flex items-center gap-2">
              {logoKey ? (
                <img src={`/app-storage/${logoKey}`} alt="" className="h-7 w-7 rounded-md object-cover" />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Building2 className="h-3.5 w-3.5" />
                </span>
              )}
              <span className="text-sm font-semibold">{companyName}</span>
            </Link>
            <Button variant="ghost" size="sm" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </header>
          <nav className="flex gap-1 overflow-x-auto border-b border-border/70 bg-card/40 px-3 py-2 md:hidden">
            {NAV.filter((n) => !n.adminOnly || isAdmin).map((item) => {
              const active = location === item.href || (item.href !== "/app" && location.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={cn(
                    "shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium",
                    active ? "bg-accent text-accent-foreground" : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <main className="px-4 py-6 md:px-8 md:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
