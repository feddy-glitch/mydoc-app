"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PageTitle } from "@/components/shell";
import { Badge, Button, Card, ErrorBox, Spinner } from "@/components/ui";
import { api, post } from "@/lib/api";
import { fmtDateShort, LAB_STATUS, SYNC_STATUS } from "@/lib/format";

export default function SyncPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["integration"], queryFn: () => api("/admin/integration"), refetchInterval: 5000 });
  const labs = useQuery({ queryKey: ["lab-queue"], queryFn: () => api<any[]>("/demo/lab-queue") });
  const inv = () => qc.invalidateQueries({ queryKey: ["integration"] });
  const outage = useMutation({ mutationFn: () => post("/admin/integration/outage"), onSuccess: inv });
  const retry = useMutation({ mutationFn: () => post("/admin/integration/retry"), onSuccess: inv });
  const lab = useMutation({ mutationFn: (id: string) => post(`/demo/labs/${id}/complete`), onSuccess: () => qc.invalidateQueries({ queryKey: ["lab-queue"] }) });
  const d = q.data;
  return (
    <>
      <PageTitle>Синхронизация и интеграция</PageTitle>
      {q.isLoading ? <Spinner /> : d ? (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card title="Коннектор MyDoc">
            <div className="space-y-1 text-sm">
              <div>Режим: <b>{d.health.mode === "demo" ? "Demo Mode" : "Integration Mode"}</b></div>
              <div>Состояние: {d.health.ok ? <b className="text-emerald-700">доступен</b> : <b className="text-red-700">недоступен</b>} · {d.health.latencyMs} мс</div>
              <div className="text-muted">{d.health.message}</div>
              <div className="text-muted">Обработчик очереди: {d.workerLastRun ? new Date(d.workerLastRun).toLocaleTimeString("ru-RU") : "—"}</div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {d.health.mode === "demo" ? <Button variant={d.outage ? "success" : "danger"} size="sm" onClick={() => outage.mutate()}>{d.outage ? "Восстановить МИС" : "Имитировать аварию МИС"}</Button> : null}
              <Button variant="outline" size="sm" onClick={() => retry.mutate()}>Повторить ошибки сейчас</Button>
            </div>
          </Card>
          <Card title="Очередь (outbox)">
            <div className="grid grid-cols-2 gap-2 text-sm">
              {Object.entries(SYNC_STATUS).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-background p-2"><Badge className={v.cls}>{v.label}</Badge><div className="text-2xl font-extrabold tabular-nums">{d.counts[k] ?? 0}</div></div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Неудачные отправки повторяются с экспоненциальной задержкой (до 10 попыток). Каждая операция идемпотентна.</p>
          </Card>
          <Card title="Имитация лаборатории (Demo)">
            <p className="mb-2 text-xs text-muted">Лаборатория «загружает» результат → он появляется у пациента и лечащего врача.</p>
            <ErrorBox error={lab.error} />
            <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">
              {labs.data?.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 rounded bg-background p-2">
                  <span>{l.title} · {l.patient.fullName.split(" ").slice(0, 2).join(" ")} · {LAB_STATUS[l.status]}</span>
                  <Button size="sm" className="shrink-0 whitespace-nowrap" onClick={() => lab.mutate(l.id)} disabled={lab.isPending}>Загрузить</Button>
                </li>
              ))}
              {labs.data && !labs.data.length ? <li className="text-muted">Нет ожидающих анализов</li> : null}
            </ul>
          </Card>
          <Card className="xl:col-span-3" title="Последние интеграционные события">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted"><tr><th className="py-2">Время</th><th>Тип</th><th>Объект</th><th>Статус</th><th>Попыток</th><th>Ошибка</th></tr></thead>
              <tbody>
                {d.recent.map((e: any) => (
                  <tr key={e.id} className="border-t border-border">
                    <td className="py-1 tabular-nums">{fmtDateShort(e.updatedAt)} {new Date(e.updatedAt).toLocaleTimeString("ru-RU")}</td>
                    <td>{e.type}</td><td className="font-mono text-xs">{e.entityId.slice(0, 10)}</td>
                    <td><Badge className={SYNC_STATUS[e.status].cls}>{SYNC_STATUS[e.status].label}</Badge></td>
                    <td>{e.attempts}</td><td className="text-xs text-red-700">{e.lastError}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      ) : <ErrorBox error={q.error} />}
    </>
  );
}
