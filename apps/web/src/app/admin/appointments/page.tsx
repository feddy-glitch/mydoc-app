"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Badge, Card, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { addDays, APPT_STATUS, fmtDateShort, fmtTime, kzDayStart, kzToday, SYNC_STATUS } from "@/lib/format";

export default function AdminAppointments() {
  const [date, setDate] = useState(kzToday());
  const q = useQuery({
    queryKey: ["admin-appointments", date],
    queryFn: () => api<any[]>(`/admin/appointments?from=${kzDayStart(date).toISOString()}&to=${kzDayStart(addDays(date, 7)).toISOString()}`),
  });
  return (
    <>
      <PageTitle actions={<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-lg border border-border bg-card px-3 py-2" aria-label="Дата" />}>Записи на 7 дней</PageTitle>
      <p className="-mt-3 mb-4 text-sm text-muted">Администратор видит только организационные данные записи — без причин обращения и диагнозов.</p>
      {q.isLoading ? <Spinner /> : (
        <Card>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">Дата</th><th>Пациент</th><th>Врач</th><th>Филиал</th><th>Статус</th><th>Синхр. с МИС</th></tr></thead>
            <tbody>
              {q.data?.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="py-2 tabular-nums">{fmtDateShort(a.start)} {fmtTime(a.start)}</td>
                  <td>{a.patient.fullName}</td>
                  <td>{a.doctor.fullName}<div className="text-xs text-muted">{a.doctor.specialty.name}</div></td>
                  <td>{a.branch.name}</td>
                  <td><Badge className={APPT_STATUS[a.status].cls}>{APPT_STATUS[a.status].label}</Badge></td>
                  <td><Badge className={SYNC_STATUS[a.syncStatus].cls}>{SYNC_STATUS[a.syncStatus].label}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
