"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Badge, Card, Empty, ErrorBox, Input, Select, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";

export default function AuditPage() {
  const [action, setAction] = useState("");
  const [result, setResult] = useState("");
  const [f, setF] = useState({ user: "", patient: "", from: "", to: "" });
  const params = Object.entries({ action, result, ...f }).filter(([, v]) => v);
  const q = useQuery({ queryKey: ["audit", params], queryFn: () => api<any[]>(`/admin/audit?${new URLSearchParams(params)}`), refetchInterval: 10000, placeholderData: keepPreviousData });
  return (
    <>
      <PageTitle>Журнал системных событий</PageTitle>
      <p className="-mt-3 mb-4 text-sm text-muted">Фиксируются вход, просмотр медкарт, изменения записей и отказы в доступе. В журнале хранятся идентификаторы, без медицинского содержания.</p>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <div className="w-64"><Input placeholder="Действие, напр. ehr.view" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Фильтр по действию" /></div>
        <div className="w-48"><Select value={result} onChange={(e) => setResult(e.target.value)} aria-label="Результат"><option value="">Все результаты</option><option value="ok">Успешно</option><option value="denied">Отказ в доступе</option></Select></div>
        <div className="w-56"><Input placeholder="Кто: имя сотрудника" value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} aria-label="Фильтр по пользователю" /></div>
        <div className="w-56"><Input placeholder="Пациент: ФИО или код" value={f.patient} onChange={(e) => setF({ ...f, patient: e.target.value })} aria-label="Фильтр по пациенту" /></div>
        <Input label="С даты" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <Input label="По дату" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
      </div>
      <ErrorBox error={q.error} />
      {q.isLoading ? <Spinner /> : !q.data?.length ? <Empty>Событий с такими условиями нет</Empty> : (
        <Card>
          <p className="mb-2 text-sm text-muted">Показаны последние события, не более 100.</p>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">Время</th><th>Кто</th><th>Действие</th><th>Объект</th><th>Пациент</th><th>Результат</th></tr></thead>
            <tbody>
              {q.data?.map((e) => (
                <tr key={e.id} className="border-t border-border">
                  <td className="py-1 tabular-nums">{new Date(e.createdAt).toLocaleString("ru-RU")}</td>
                  <td>{e.actor?.fullName ?? "—"} <span className="text-xs text-muted">{ROLE_LABEL[e.actorRole] ?? ""}</span></td>
                  <td className="font-mono text-xs">{e.action}</td>
                  <td className="text-xs">{e.entity} {e.entityId?.slice(0, 10)}</td>
                  <td className="font-mono text-xs">{e.patientId ?? ""}</td>
                  <td><Badge className={e.result === "ok" ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-900"}>{e.result === "ok" ? "успешно" : "отказ"}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
