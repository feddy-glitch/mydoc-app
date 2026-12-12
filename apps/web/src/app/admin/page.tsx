"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PageTitle } from "@/components/shell";
import { Card, Spinner } from "@/components/ui";
import { api } from "@/lib/api";

export default function Overview() {
  const q = useQuery({ queryKey: ["overview"], queryFn: () => api("/admin/overview"), refetchInterval: 15000 });
  const d = q.data;
  const tiles = d ? [
    { label: "Клиник", value: d.clinics, href: "/admin/clinics" },
    { label: "Филиалов", value: d.branches, href: "/admin/clinics" },
    { label: "Активных врачей", value: d.doctors, href: "/admin/doctors" },
    { label: "Записей за 24 ч", value: d.apptsToday, href: "/admin/appointments" },
    { label: "Синхронизация: в очереди", value: d.sync.pending, href: "/admin/sync" },
    { label: "Синхронизация: ошибки", value: d.sync.failed, href: "/admin/sync", warn: d.sync.failed > 0 },
    { label: "Событий в журнале за 24 ч", value: d.audit24, href: "/admin/audit" },
  ] : [];
  return (
    <>
      <PageTitle>Обзор</PageTitle>
      {q.isLoading ? <Spinner /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {tiles.map((t) => (
            <Link key={t.label} href={t.href}>
              <Card className={t.warn ? "border-red-400" : "hover:ring-2 hover:ring-primary"}>
                <div className="text-sm text-muted">{t.label}</div>
                <div className="text-3xl font-extrabold tabular-nums">{t.value}</div>
                {t.warn ? <div className="text-xs font-bold text-red-700">требует внимания</div> : null}
              </Card>
            </Link>
          ))}
        </div>
      )}
      <Card className="mt-6" title="Принцип доступа">
        <p className="text-sm text-muted">Администратор управляет клиниками, филиалами, специалистами, расписаниями и доступами сотрудников. Клинические данные пациентов (диагнозы, анализы, заключения) администратору недоступны — это проверяется на сервере при каждом запросе.</p>
      </Card>
    </>
  );
}
