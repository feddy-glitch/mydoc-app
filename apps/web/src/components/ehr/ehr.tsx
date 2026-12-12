"use client";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, FileText, FlaskConical, History, Pill, Stethoscope } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import { age, fmtDate, fmtDateShort, LAB_STATUS } from "@/lib/format";
import { Badge, Card, cn, Empty, ErrorBox, Flag, Spinner, Tabs } from "../ui";

export function useEhr(patientId?: string) {
  return useQuery({ queryKey: ["ehr", patientId], queryFn: () => api(`/patients/${patientId}/ehr`), enabled: !!patientId });
}

/** Шапка пациента: важные медицинские сведения всегда на виду */
export function PatientHeader({ p }: { p: any }) {
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold">{p.fullName}</h2>
          <p className="text-sm text-muted">
            {p.gender === "F" ? "Ж" : "М"}, {age(p.birthDate)} лет · {fmtDate(p.birthDate)} · ИИН {p.iin} · {p.bloodType ?? "группа крови не указана"}
          </p>
        </div>
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-2">
        <div className={cn("rounded-lg p-3", p.allergies.length ? "bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-200" : "bg-background")}>
          <div className="flex items-center gap-1 text-xs font-bold uppercase"><AlertTriangle size={14} /> Аллергии</div>
          <div className="text-sm font-semibold">{p.allergies.length ? p.allergies.join(", ") : "Не выявлены"}</div>
        </div>
        <div className="rounded-lg bg-background p-3">
          <div className="text-xs font-bold uppercase text-muted">Хронические заболевания</div>
          <div className="text-sm">{p.chronic.length ? p.chronic.join("; ") : "Нет"}</div>
          {p.surgeries.length ? <div className="mt-1 text-xs text-muted">Операции: {p.surgeries.join("; ")}</div> : null}
        </div>
      </div>
    </Card>
  );
}

export function LabTable({ lab }: { lab: any }) {
  if (lab.status !== "READY") return <p className="text-sm text-muted">Статус: {LAB_STATUS[lab.status]}</p>;
  if (!lab.values?.length) return <p className="text-sm">{lab.conclusion}</p>;
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-muted">
        <tr><th className="py-1">Показатель</th><th>Значение</th><th>Норма</th><th>Оценка</th></tr>
      </thead>
      <tbody>
        {lab.values.map((v: any) => (
          <tr key={v.name} className="border-t border-border">
            <td className="py-1">{v.name}</td>
            <td className="font-semibold">{v.value} {v.unit}</td>
            <td className="text-muted">{v.refRange}</td>
            <td><Flag flag={v.flag} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DocumentBody({ id }: { id: string }) {
  // Отложенная загрузка: тело документа запрашивается только при открытии
  const q = useQuery({ queryKey: ["document", id], queryFn: () => api(`/documents/${id}`) });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} />;
  return (
    <div className="mt-2 rounded-lg bg-background p-3 text-sm whitespace-pre-wrap">
      {q.data.body}
      {q.data.signed ? <div className="mt-2 text-xs text-muted">Подписан · SHA-256 {q.data.contentHash?.slice(0, 16)}…</div> : null}
    </div>
  );
}

function HistoryList({ patientId }: { patientId: string }) {
  const q = useQuery({ queryKey: ["ehr", patientId, "history"], queryFn: () => api<any[]>(`/patients/${patientId}/history`) });
  if (q.isLoading) return <Spinner />;
  return (
    <ul className="space-y-2 text-sm">
      {q.data?.map((r) => (
        <li key={r.id} className="rounded-lg border border-border p-2">
          <b>{new Date(r.createdAt).toLocaleString("ru-RU")}</b> · {r.entity} · {({ sign: "подписано", amend: "исправлено", create: "создано", upload: "загружено", result: "результат" } as any)[r.action] ?? r.action} · версия {r.version}
          <div className="text-xs text-muted">Автор: {r.author?.fullName ?? "—"}{r.reason ? ` · причина: ${r.reason}` : ""}</div>
        </li>
      ))}
    </ul>
  );
}

type Tab = "visits" | "labs" | "rx" | "docs" | "history";

/** Электронная медкарта: всё на одном экране с вкладками */
export function EhrTabs({ ehr, compact }: { ehr: any; compact?: boolean }) {
  const [tab, setTab] = useState<Tab>("visits");
  const [open, setOpen] = useState<string | null>(null);
  const doctor = (id: string) => ehr.doctors.find((d: any) => d.id === id);
  return (
    <Card>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "visits", label: <span className="flex items-center gap-1"><Stethoscope size={14} /> Визиты ({ehr.visits.length})</span> },
          { value: "labs", label: <span className="flex items-center gap-1"><FlaskConical size={14} /> Анализы ({ehr.labs.length})</span> },
          { value: "rx", label: <span className="flex items-center gap-1"><Pill size={14} /> Назначения</span> },
          { value: "docs", label: <span className="flex items-center gap-1"><FileText size={14} /> Документы</span> },
          ...(compact ? [] : [{ value: "history" as Tab, label: <span className="flex items-center gap-1"><History size={14} /> История изменений</span> }]),
        ]}
      />
      <div className={cn("mt-3 space-y-2 overflow-y-auto", compact ? "max-h-[55vh]" : "")}>
        {tab === "visits" &&
          (ehr.visits.length ? ehr.visits.map((v: any) => (
            <details key={v.id} className="rounded-lg border border-border p-3">
              <summary className="cursor-pointer text-sm">
                <b>{fmtDate(v.date)}</b> · {v.diagnosisCode} {v.diagnosisName}
                <span className="text-muted"> · {doctor(v.doctorId)?.specialty?.name} {doctor(v.doctorId)?.fullName}</span>
                {v.status === "AMENDED" ? <Badge className="ml-2 bg-amber-100 text-amber-900">исправлено</Badge> : null}
              </summary>
              <dl className="mt-2 grid gap-1 text-sm">
                <div><dt className="inline font-semibold">Жалобы: </dt><dd className="inline">{v.complaints}</dd></div>
                <div><dt className="inline font-semibold">Анамнез: </dt><dd className="inline">{v.anamnesis}</dd></div>
                <div><dt className="inline font-semibold">Объективно: </dt><dd className="inline">{v.objective}</dd></div>
                <div><dt className="inline font-semibold">Рекомендации: </dt><dd className="inline">{v.recommendations}</dd></div>
              </dl>
            </details>
          )) : <Empty>Визитов нет</Empty>)}
        {tab === "labs" &&
          (ehr.labs.length ? ehr.labs.map((l: any) => {
            const abn = (l.values ?? []).filter((v: any) => v.flag !== "normal").length;
            return (
              <details key={l.id} className="rounded-lg border border-border p-3">
                <summary className="cursor-pointer text-sm">
                  <b>{l.title}</b> · {fmtDateShort(l.date)} · {LAB_STATUS[l.status]}
                  {abn ? <Badge className="ml-2 bg-red-100 text-red-900">отклонений: {abn}</Badge> : null}
                </summary>
                <div className="mt-2"><LabTable lab={l} /></div>
              </details>
            );
          }) : <Empty>Анализов нет</Empty>)}
        {tab === "rx" &&
          (ehr.prescriptions.length ? ehr.prescriptions.map((p: any) => (
            <div key={p.id} className="flex items-start justify-between rounded-lg border border-border p-3 text-sm">
              <div>
                <b>{p.drug}</b> {p.dosage} — {p.schedule}
                <div className="text-xs text-muted">с {fmtDateShort(p.startDate)}, {p.durationDays} дн.{p.note ? ` · ${p.note}` : ""}</div>
              </div>
              <Badge className={p.status === "active" ? "bg-emerald-100 text-emerald-900" : ""}>{p.status === "active" ? "Активно" : "Завершено"}</Badge>
            </div>
          )) : <Empty>Назначений нет</Empty>)}
        {tab === "docs" &&
          (ehr.documents.length ? ehr.documents.map((d: any) => (
            <div key={d.id} className="rounded-lg border border-border p-3 text-sm">
              <button className="w-full text-left" onClick={() => setOpen(open === d.id ? null : d.id)} aria-expanded={open === d.id}>
                <b>{d.title}</b> · {fmtDateShort(d.date)} · {d.issuedBy} <span className="text-xs text-muted">({d.sizeKb} КБ)</span>
                {d.type === "external" ? <Badge className="ml-2 bg-violet-100 text-violet-900">загружен пациентом</Badge> : null}
              </button>
              {open === d.id ? <DocumentBody id={d.id} /> : null}
            </div>
          )) : <Empty>Документов нет</Empty>)}
        {tab === "history" && <HistoryList patientId={ehr.patient.id} />}
      </div>
    </Card>
  );
}
