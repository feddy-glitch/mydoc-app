"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Card, Empty, ErrorBox, Input, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { addDays, kzToday } from "@/lib/format";

const COLS = [["total", "Всего записей"], ["completed", "Завершено"], ["noShow", "Неявки"], ["cancelled", "Отмены"], ["signed", "Подписано протоколов"], ["drafts", "В черновиках"]] as const;

export default function ActivityPage() {
  const [from, setFrom] = useState(addDays(kzToday(), -30));
  const [to, setTo] = useState(kzToday());
  const valid = !!from && !!to && from <= to;
  const q = useQuery({ queryKey: ["doctor-activity", from, to], queryFn: () => api<any[]>(`/admin/doctor-activity?from=${from}&to=${to}`), enabled: valid });
  const rows = q.data && [...q.data].sort((a, b) => b.total - a.total);
  return (
    <>
      <PageTitle>Активность врачей</PageTitle>
      <p className="-mt-3 mb-4 text-sm text-muted">Только количество приёмов и протоколов. Содержание протоколов администратору недоступно.</p>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input label="С даты" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="По дату" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <ErrorBox error={q.error ?? (valid ? null : new Error("Проверьте даты: начало периода должно быть не позже конца"))} />
      {q.isLoading ? <Spinner /> : rows ? (
        <Card>
          {rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted"><tr><th className="py-2">Врач</th>{COLS.map(([k, l]) => <th key={k} className="px-2 text-right">{l}</th>)}</tr></thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.id} className="border-t border-border">
                      <td className="py-2 font-semibold">{d.fullName}<div className="text-xs font-normal text-muted">{d.specialty}</div></td>
                      {COLS.map(([k]) => <td key={k} className="px-2 text-right tabular-nums">{d[k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>Врачей нет</Empty>}
        </Card>
      ) : null}
    </>
  );
}
