"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Button, Card, Empty, ErrorBox, Select, Spinner } from "@/components/ui";
import { api, del, patch, post } from "@/lib/api";
import { fmtDateTime, hhmmToMinutes, minutesToHHMM, ROLE_LABEL } from "@/lib/format";

const WD = ["", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

export default function SchedulesPage() {
  const qc = useQueryClient();
  const doctors = useQuery({ queryKey: ["admin-doctors"], queryFn: () => api<any[]>("/admin/doctors") });
  const clinics = useQuery({ queryKey: ["admin-clinics"], queryFn: () => api<any[]>("/admin/clinics") });
  const [picked, setDoctorId] = useState("");
  const doctorId = picked || doctors.data?.[0]?.id;
  const rules = useQuery({ queryKey: ["rules", doctorId], queryFn: () => api<any[]>(`/admin/schedule-rules?doctorId=${doctorId}`), enabled: !!doctorId });
  const changes = useQuery({ queryKey: ["schedule-changes", doctorId], queryFn: () => api<any[]>(`/admin/schedule-changes?doctorId=${doctorId}`), enabled: !!doctorId });
  const doctor = doctors.data?.find((d) => d.id === doctorId);
  const rooms = clinics.data?.flatMap((c) => c.branches).flatMap((b: any) => b.rooms.map((r: any) => ({ ...r, branchName: b.name }))) ?? [];
  const inv = () => { qc.invalidateQueries({ queryKey: ["rules"] }); qc.invalidateQueries({ queryKey: ["schedule-changes"] }); };
  const [n, setN] = useState({ weekday: 6, start: "10:00", end: "14:00", branchId: "", roomId: "" });
  const add = useMutation({
    mutationFn: () => post("/admin/schedule-rules", { doctorId, branchId: n.branchId || doctor?.branches[0]?.branchId, roomId: n.roomId || null, weekday: n.weekday, startMinute: hhmmToMinutes(n.start), endMinute: hhmmToMinutes(n.end) }),
    onSuccess: inv,
  });
  const upd = useMutation({ mutationFn: ({ id, body }: any) => patch(`/admin/schedule-rules/${id}`, body), onSuccess: inv });
  const rm = useMutation({ mutationFn: (id: string) => del(`/admin/schedule-rules/${id}`), onSuccess: inv });
  return (
    <>
      <PageTitle>Расписания и кабинеты</PageTitle>
      <div className="mb-4 max-w-md">
        <Select label="Специалист" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
          {doctors.data?.map((d) => <option key={d.id} value={d.id}>{d.fullName} · {d.specialty.name}</option>)}
        </Select>
      </div>
      <ErrorBox error={add.error ?? upd.error ?? rm.error} />
      {rules.isLoading ? <Spinner /> : (
        <Card>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">День</th><th>Филиал</th><th>Кабинет</th><th>Часы</th><th>Слот</th><th>Статус</th><th /></tr></thead>
            <tbody>
              {rules.data?.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="py-2 font-semibold">{WD[r.weekday]}</td>
                  <td>{r.branch.name}</td>
                  <td>
                    <select value={r.roomId ?? ""} onChange={(e) => upd.mutate({ id: r.id, body: { roomId: e.target.value || null, version: r.version } })} className="rounded border border-border bg-card px-1" aria-label="Кабинет">
                      <option value="">—</option>
                      {rooms.filter((x) => x.branchId === r.branchId).map((x) => <option key={x.id} value={x.id}>{x.number}</option>)}
                    </select>
                  </td>
                  <td className="tabular-nums">{minutesToHHMM(r.startMinute)}–{minutesToHHMM(r.endMinute)}</td>
                  <td>{r.slotMinutes} мин</td>
                  <td>{r.isActive ? "Активно" : "Выключено"}</td>
                  <td className="space-x-1 text-right">
                    <Button size="sm" variant="outline" onClick={() => upd.mutate({ id: r.id, body: { isActive: !r.isActive, version: r.version } })}>{r.isActive ? "Выключить" : "Включить"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => rm.mutate(r.id)}>Удалить</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4 text-sm">
            <Select label="День" value={n.weekday} onChange={(e) => setN({ ...n, weekday: +e.target.value })}>{WD.slice(1).map((w, i) => <option key={w} value={i + 1}>{w}</option>)}</Select>
            <Select label="Филиал" value={n.branchId} onChange={(e) => setN({ ...n, branchId: e.target.value })}>{doctor?.branches.map((b: any) => <option key={b.branchId} value={b.branchId}>{b.branch.name}</option>)}</Select>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">С</span><input type="time" value={n.start} onChange={(e) => setN({ ...n, start: e.target.value })} className="h-10 rounded-lg border border-border bg-card px-2" /></label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-muted">До</span><input type="time" value={n.end} onChange={(e) => setN({ ...n, end: e.target.value })} className="h-10 rounded-lg border border-border bg-card px-2" /></label>
            <Button onClick={() => add.mutate()}>Добавить интервал</Button>
          </div>
        </Card>
      )}
      <Card className="mt-6" title="Журнал изменений графика">
        <ErrorBox error={changes.error} />
        {changes.data?.length ? (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">Когда</th><th>Кто</th><th>Было</th><th>Стало</th></tr></thead>
            <tbody>
              {changes.data.map((x) => (
                <tr key={x.id} className="border-t border-border">
                  <td className="py-2 pr-2">{fmtDateTime(x.at)}</td>
                  <td>{x.actor?.fullName ?? "—"} <span className="text-xs text-muted">{ROLE_LABEL[x.actor?.role] ?? ""}</span></td>
                  <td>{x.before ?? "не было"}</td>
                  <td className="font-semibold">{x.after ?? "удалено"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Empty>График этого врача ещё не меняли</Empty>}
      </Card>
    </>
  );
}
