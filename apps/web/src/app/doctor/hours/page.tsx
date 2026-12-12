"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageTitle } from "@/components/shell";
import { Button, Card, ErrorBox, Spinner } from "@/components/ui";
import { api, patch } from "@/lib/api";
import { hhmmToMinutes, minutesToHHMM } from "@/lib/format";

const WD = ["", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];

export default function HoursPage() {
  const qc = useQueryClient();
  const rules = useQuery({ queryKey: ["rules"], queryFn: () => api<any[]>("/doctor/schedule-rules") });
  const m = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) => patch(`/doctor/schedule-rules/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["rules"] }),
  });
  return (
    <>
      <PageTitle>Моё рабочее время</PageTitle>
      <p className="mb-4 text-sm text-muted">Изменения сразу меняют свободные слоты в мобильном приложении пациентов (событие <code>slots.changed</code>). Уже созданные записи не удаляются.</p>
      <ErrorBox error={m.error} />
      {rules.isLoading ? <Spinner /> : (
        <Card>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted"><tr><th className="py-2">День</th><th>Филиал</th><th>Кабинет</th><th>Начало</th><th>Окончание</th><th>Статус</th><th /></tr></thead>
            <tbody>
              {rules.data?.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="py-2 font-semibold">{WD[r.weekday]}</td>
                  <td>{r.branch.name}</td>
                  <td>{r.room?.number ?? "—"}</td>
                  <td><input type="time" defaultValue={minutesToHHMM(r.startMinute)} onBlur={(e) => e.target.value && hhmmToMinutes(e.target.value) !== r.startMinute && m.mutate({ id: r.id, body: { startMinute: hhmmToMinutes(e.target.value) } })} className="rounded border border-border bg-card px-2 py-1" aria-label="Начало" /></td>
                  <td><input type="time" defaultValue={minutesToHHMM(r.endMinute)} onBlur={(e) => e.target.value && hhmmToMinutes(e.target.value) !== r.endMinute && m.mutate({ id: r.id, body: { endMinute: hhmmToMinutes(e.target.value) } })} className="rounded border border-border bg-card px-2 py-1" aria-label="Окончание" /></td>
                  <td>{r.isActive ? "Приём ведётся" : "Закрыто"}</td>
                  <td><Button size="sm" variant={r.isActive ? "outline" : "success"} onClick={() => m.mutate({ id: r.id, body: { isActive: !r.isActive } })}>{r.isActive ? "Закрыть" : "Открыть"}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
