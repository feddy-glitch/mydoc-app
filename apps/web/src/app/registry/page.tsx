"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "@/components/shell";
import { Badge, Button, Card, ErrorBox, Input, Spinner } from "@/components/ui";
import { api, post } from "@/lib/api";
import { addDays, APPT_STATUS, fmtTime, kzDayStart, kzToday } from "@/lib/format";

export default function Registry() {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const today = kzToday();
  const list = useQuery({
    queryKey: ["admin-appointments", "registry"],
    queryFn: () => api<any[]>(`/admin/appointments?from=${kzDayStart(today).toISOString()}&to=${kzDayStart(addDays(today, 1)).toISOString()}`).catch(() => []),
  });
  const m = useMutation({ mutationFn: () => post("/appointments/check-in", { code: code.trim() }), onSuccess: () => { setCode(""); qc.invalidateQueries(); } });
  return (
    <>
      <PageTitle>Регистратура · электронная очередь</PageTitle>
      <Card className="mb-4 max-w-xl" title="Регистрация по QR-коду записи">
        <form onSubmit={(e) => { e.preventDefault(); m.mutate(); }} className="flex gap-2">
          <div className="flex-1"><Input placeholder="Отсканируйте QR или введите код (напр. CHK-A2)" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Код записи" /></div>
          <Button type="submit" disabled={!code || m.isPending}>Отметить приход</Button>
        </form>
        <ErrorBox error={m.error} />
        {m.data ? <p className="mt-2 rounded-lg bg-emerald-50 p-2 text-sm text-emerald-900">{m.data.patient.fullName} зарегистрирован(а). Номер в очереди: <b>{m.data.queueNumber}</b>, кабинет врача {m.data.doctor.fullName}.</p> : null}
      </Card>
      {list.isLoading ? <Spinner /> : (
        <Card title="Сегодня">
          <ul className="space-y-1 text-sm">
            {list.data?.map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded bg-background p-2">
                <span><b className="tabular-nums">{fmtTime(a.start)}</b> {a.patient.fullName} → {a.doctor.fullName}</span>
                <Badge className={APPT_STATUS[a.status].cls}>{APPT_STATUS[a.status].label}{a.queueNumber ? ` №${a.queueNumber}` : ""}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
