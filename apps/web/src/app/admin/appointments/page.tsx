"use client";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Badge, Button, Card, Empty, ErrorBox, Input, Select, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { addDays, APPT_STATUS, fmtDateShort, fmtDateTime, fmtTime, kzDayStart, kzToday, SOURCE_LABEL, SYNC_STATUS } from "@/lib/format";

const LIMIT = 500; // столько строк отдаёт сервер

export default function AdminAppointments() {
  const [f, setF] = useState({ from: kzToday(), to: addDays(kzToday(), 6), clinicId: "", branchId: "", doctorId: "", status: "", source: "" });
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }));
  const clinics = useQuery({ queryKey: ["admin-clinics"], queryFn: () => api<any[]>("/admin/clinics") });
  const doctors = useQuery({ queryKey: ["admin-doctors"], queryFn: () => api<any[]>("/admin/doctors") });
  const { from, to, ...filters } = f;
  const valid = !!from && !!to && from <= to;
  const q = useQuery({
    queryKey: ["admin-appointments", f],
    queryFn: () => api<any[]>(`/admin/appointments?${new URLSearchParams({ from: kzDayStart(from).toISOString(), to: kzDayStart(addDays(to, 1)).toISOString(), ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) })}`),
    enabled: valid,
  });
  const branches = (clinics.data ?? []).filter((c) => !f.clinicId || c.id === f.clinicId).flatMap((c) => c.branches);
  const exportCsv = () => downloadCsv(`zapisi-${from}-${to}.csv`, [
    ["Дата и время", "Пациент", "Врач", "Специальность", "Клиника", "Филиал", "Статус", "Источник", "Создана"],
    ...q.data!.map((a) => [fmtDateTime(a.start), a.patient.fullName, a.doctor.fullName, a.doctor.specialty.name, a.branch.clinic.name, a.branch.name, APPT_STATUS[a.status].label, SOURCE_LABEL[a.source] ?? "", fmtDateTime(a.createdAt)]),
  ]);
  return (
    <>
      <PageTitle actions={<Button variant="outline" onClick={exportCsv} disabled={!q.data?.length}><Download size={16} /> Скачать CSV</Button>}>Записи</PageTitle>
      <p className="-mt-3 mb-4 text-sm text-muted">Администратор видит только организационные данные записи — без причин обращения и диагнозов.</p>
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="С даты" type="date" value={from} onChange={(e) => set({ from: e.target.value })} />
        <Input label="По дату" type="date" value={to} onChange={(e) => set({ to: e.target.value })} />
        <Select label="Клиника" value={f.clinicId} onChange={(e) => set({ clinicId: e.target.value, branchId: "" })}>
          <option value="">Все клиники</option>
          {clinics.data?.map((c) => <option key={c.id} value={c.id}>{c.city}: {c.name}</option>)}
        </Select>
        <Select label="Филиал" value={f.branchId} onChange={(e) => set({ branchId: e.target.value })}>
          <option value="">Все филиалы</option>
          {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name} — {b.address}</option>)}
        </Select>
        <Select label="Врач" value={f.doctorId} onChange={(e) => set({ doctorId: e.target.value })}>
          <option value="">Все врачи</option>
          {doctors.data?.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
        </Select>
        <Select label="Статус" value={f.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">Все статусы</option>
          {Object.entries(APPT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <Select label="Источник" value={f.source} onChange={(e) => set({ source: e.target.value })}>
          <option value="">Все источники</option>
          {Object.entries(SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <ErrorBox error={q.error ?? (valid ? null : new Error("Проверьте даты: начало периода должно быть не позже конца"))} />
      {q.isLoading ? <Spinner /> : q.data ? (
        <Card>
          <p className="mb-2 text-sm" role="status">
            Найдено: <b>{q.data.length}</b>
            {q.data.length >= LIMIT ? <span className="font-semibold text-red-700"> — показаны и выгружаются только первые {LIMIT}. Сузьте период или фильтры.</span> : null}
          </p>
          {q.data.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted"><tr><th className="py-2">Дата</th><th>Пациент</th><th>Врач</th><th>Филиал</th><th>Статус</th><th>Источник</th><th>Синхр. с МИС</th></tr></thead>
                <tbody>
                  {q.data.map((a) => (
                    <tr key={a.id} className="border-t border-border">
                      <td className="py-2 pr-2 tabular-nums">{fmtDateShort(a.start)} {fmtTime(a.start)}</td>
                      <td>{a.patient.fullName}</td>
                      <td>{a.doctor.fullName}<div className="text-xs text-muted">{a.doctor.specialty.name}</div></td>
                      <td>{a.branch.name}<div className="text-xs text-muted">{a.branch.clinic.name}</div></td>
                      <td><Badge className={APPT_STATUS[a.status].cls}>{APPT_STATUS[a.status].label}</Badge></td>
                      <td>{SOURCE_LABEL[a.source] ?? "—"}</td>
                      <td><Badge className={SYNC_STATUS[a.syncStatus].cls}>{SYNC_STATUS[a.syncStatus].label}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>Записей с такими условиями нет</Empty>}
        </Card>
      ) : null}
    </>
  );
}
