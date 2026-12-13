"use client";
import { useQuery } from "@tanstack/react-query";
import { Activity, Building2, ChartColumn, CalendarDays, ClipboardList, FileClock, LayoutDashboard, LogOut, Moon, QrCode, RefreshCw, Stethoscope, Sun, Users, UserCog, BookOpen, Clock } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { useAuth, useSync } from "./providers";
import { cn } from "./ui";

const NAV: Record<string, { href: string; label: string; icon: any }[]> = {
  DOCTOR: [
    { href: "/doctor", label: "Расписание", icon: CalendarDays },
    { href: "/doctor/patients", label: "Пациенты", icon: Users },
    { href: "/doctor/protocols", label: "Протоколы", icon: BookOpen },
    { href: "/doctor/hours", label: "Моё рабочее время", icon: Clock },
  ],
  ADMIN: [
    { href: "/admin", label: "Обзор", icon: LayoutDashboard },
    { href: "/admin/clinics", label: "Клиники и филиалы", icon: Building2 },
    { href: "/admin/doctors", label: "Специалисты", icon: Stethoscope },
    { href: "/admin/schedules", label: "Расписания", icon: Clock },
    { href: "/admin/appointments", label: "Записи", icon: CalendarDays },
    { href: "/admin/activity", label: "Активность врачей", icon: ChartColumn },
    { href: "/admin/users", label: "Доступы сотрудников", icon: UserCog },
    { href: "/admin/sync", label: "Синхронизация", icon: RefreshCw },
    { href: "/admin/audit", label: "Журнал событий", icon: FileClock },
  ],
  REGISTRAR: [{ href: "/registry", label: "Регистратура", icon: QrCode }],
};

export function SyncBadge() {
  const { state, lastSync } = useSync();
  const label = state === "online" ? "В сети" : state === "offline" ? "Нет соединения" : "Подключение…";
  return (
    <div className="flex items-center gap-2 text-xs" aria-live="polite">
      <span className={cn("h-2.5 w-2.5 rounded-full", state === "online" ? "bg-emerald-500" : state === "offline" ? "bg-red-500" : "bg-amber-500")} aria-hidden />
      <span className="font-semibold">{label}</span>
      {lastSync ? <span className="text-muted">· синхр. {lastSync.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span> : null}
    </div>
  );
}

export function Shell({ role, children }: { role: "DOCTOR" | "ADMIN" | "REGISTRAR"; children: ReactNode }) {
  const { user, ready, logout } = useAuth();
  const router = useRouter();
  const path = usePathname();
  const health = useQuery({ queryKey: ["health"], queryFn: () => api<{ mode: string }>("/health"), staleTime: 300_000 });

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login");
    else if (user.role !== role) router.replace(user.role === "DOCTOR" ? "/doctor" : user.role === "ADMIN" ? "/admin" : user.role === "REGISTRAR" ? "/registry" : "/login");
  }, [ready, user, role, router]);

  if (!user || user.role !== role) return <div className="p-10 text-center text-muted">Загрузка…</div>;

  const toggleTheme = () => {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("mydoc.theme", dark ? "dark" : "light");
  };

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card p-4 md:flex">
        <div className="mb-6 flex items-center gap-2">
          <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg text-white", role === "DOCTOR" ? "bg-doctor" : "bg-primary")}>
            <Activity size={20} />
          </div>
          <div>
            <div className="font-extrabold">MyDoc</div>
            <div className="text-xs text-muted">{role === "DOCTOR" ? "Рабочее место врача" : role === "ADMIN" ? "Администрирование" : "Регистратура"}</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Основное меню">
          {NAV[role].map((n) => {
            const active = n.href === path || (n.href !== "/doctor" && n.href !== "/admin" && path.startsWith(n.href));
            return (
              <Link key={n.href} href={n.href} className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium", active ? "bg-background font-bold" : "text-muted hover:bg-background")}>
                <n.icon size={18} /> {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-3 border-t border-border pt-3">
          <div className="text-sm">
            <div className="font-semibold">{user.fullName}</div>
            <div className="text-xs text-muted">{ROLE_LABEL[user.role]}</div>
          </div>
          <div className="flex gap-2">
            <button onClick={toggleTheme} className="rounded-lg border border-border p-2" aria-label="Переключить тему">
              <Sun size={16} className="hidden dark:block" />
              <Moon size={16} className="dark:hidden" />
            </button>
            <button onClick={() => logout()} className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-border p-2 text-sm">
              <LogOut size={16} /> Выйти
            </button>
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-border bg-card/90 px-6 py-2 backdrop-blur">
          <div className="flex items-center gap-3">
            {health.data?.mode !== "integration" ? (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">DEMO MODE · искусственные данные, внешние системы имитируются</span>
            ) : (
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-900">INTEGRATION MODE</span>
            )}
            <nav className="flex gap-2 md:hidden">
              {NAV[role].map((n) => (
                <Link key={n.href} href={n.href} className="text-xs underline">{n.label}</Link>
              ))}
            </nav>
          </div>
          <SyncBadge />
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-extrabold">{children}</h1>
      {actions}
    </div>
  );
}

export { ClipboardList };
