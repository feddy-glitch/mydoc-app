"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { EhrTabs, PatientHeader, useEhr } from "@/components/ehr/ehr";
import { Button, Card, ErrorBox, Input, Select, Spinner, Textarea } from "@/components/ui";
import { api, post } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";

type Rx = { drug: string; dosage: string; schedule: string; durationDays: number; note?: string };
interface Form {
  complaints: string; anamnesis: string; objective: string; diagnosisCode: string; diagnosisName: string; recommendations: string;
  protocolId?: string; prescriptions: Rx[]; labOrders: string[];
}
const EMPTY: Form = { complaints: "", anamnesis: "", objective: "", diagnosisCode: "", diagnosisName: "", recommendations: "", prescriptions: [], labOrders: [] };

export default function VisitPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const appt = useQuery({ queryKey: ["appointments", id], queryFn: () => api(`/appointments/${id}`) });
  const draft = useQuery({ queryKey: ["draft", id], queryFn: () => api(`/appointments/${id}/draft`) });
  const ehr = useEhr(appt.data?.patientId);
  const protocols = useQuery({
    queryKey: ["protocols", appt.data?.doctor?.specialtyId],
    queryFn: () => api<any[]>(`/catalog/protocols?specialtyId=${appt.data.doctor.specialtyId}`),
    enabled: !!appt.data,
  });
  const allProtocols = useQuery({ queryKey: ["protocols-all"], queryFn: () => api<any[]>(`/catalog/protocols`) });

  const [form, setForm] = useState<Form>(EMPTY);
  const [version, setVersion] = useState<number | undefined>();
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [dirty, setDirty] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [signed, setSigned] = useState<any>(null);
  const loaded = useRef(false);

  // Восстановление черновика с сервера
  useEffect(() => {
    if (loaded.current || draft.isLoading || !appt.data) return;
    loaded.current = true;
    if (draft.data) {
      const d = draft.data;
      setForm({ ...EMPTY, ...d, protocolId: d.protocolId ?? undefined });
      setVersion(d.version);
      setSavedAt(new Date(d.updatedAt));
    } else {
      setForm((f) => ({ ...f, complaints: appt.data.reason ?? "" }));
    }
  }, [draft.isLoading, draft.data, appt.data]);

  const set = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
  };

  const save = useMutation({
    mutationFn: () => post("/visits/draft", { appointmentId: id, ...form, version }),
    onSuccess: (v) => { setVersion(v.version); setSavedAt(new Date()); setDirty(false); },
  });
  // Автосохранение черновика через 3 секунды после последнего изменения
  useEffect(() => {
    if (!dirty || signed) return;
    const t = setTimeout(() => save.mutate(), 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, dirty]);

  const sign = useMutation({
    mutationFn: () => post("/visits/sign", { appointmentId: id, ...form }),
    onSuccess: (v) => { setSigned(v); qc.invalidateQueries({ queryKey: ["schedule"] }); qc.invalidateQueries({ queryKey: ["ehr"] }); },
  });

  const applyProtocol = (pid: string) => {
    const p = allProtocols.data?.find((x) => x.id === pid);
    if (!p) return set({ protocolId: undefined });
    const t = p.data.template;
    set({
      protocolId: p.id,
      diagnosisCode: p.data.diagnosis.code,
      diagnosisName: p.data.diagnosis.name,
      complaints: form.complaints || t.complaints,
      anamnesis: form.anamnesis || t.anamnesis,
      objective: form.objective || t.objective,
      recommendations: form.recommendations || t.recommendations,
    });
  };
  const protocol = allProtocols.data?.find((x) => x.id === form.protocolId);

  if (appt.isLoading) return <Spinner />;
  if (appt.error) return <ErrorBox error={appt.error} />;
  const a = appt.data;

  if (signed) {
    return (
      <Card className="mx-auto max-w-xl text-center">
        <CheckCircle2 className="mx-auto text-doctor" size={48} />
        <h1 className="mt-2 text-2xl font-extrabold">Приём подписан и сохранён</h1>
        <p className="mt-2 text-muted">Сервер подтвердил сохранение. Заключение, назначения ({form.prescriptions.length}) и направления ({form.labOrders.length}) доступны пациенту в приложении. Пациент получил уведомление без медицинских подробностей.</p>
        <div className="mt-4 flex justify-center gap-2">
          <Link href="/doctor"><Button variant="success">К расписанию</Button></Link>
          <Link href={`/doctor/patients/${a.patientId}`}><Button variant="outline">Карта пациента</Button></Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="space-y-4">
        {ehr.data ? <PatientHeader p={ehr.data.patient} /> : <Spinner />}
        {ehr.data ? <EhrTabs ehr={ehr.data} compact /> : null}
      </div>

      <div className="space-y-4">
        <Card
          title={`Приём · ${fmtDateTime(a.start)} · ${a.branch.name}`}
          action={
            <span className="text-xs text-muted" aria-live="polite">
              {save.isPending ? "Сохраняем черновик…" : save.error ? <span className="text-red-600">Черновик не сохранён: нет связи</span> : savedAt ? `Черновик на сервере · ${savedAt.toLocaleTimeString("ru-RU")}` : "Черновик не сохранён"}
            </span>
          }
        >
          <div className="grid gap-3">
            <div className="grid gap-3 md:grid-cols-2">
              <Select label="Клинический протокол (автозаполнение)" value={form.protocolId ?? ""} onChange={(e) => applyProtocol(e.target.value)}>
                <option value="">— без протокола —</option>
                <optgroup label="По специальности">
                  {protocols.data?.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.icd.join(", ")})</option>)}
                </optgroup>
                <optgroup label="Все протоколы">
                  {allProtocols.data?.filter((p) => !protocols.data?.some((x) => x.id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </optgroup>
              </Select>
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <Input label="МКБ-10" value={form.diagnosisCode} onChange={(e) => set({ diagnosisCode: e.target.value.toUpperCase() })} />
                <Input label="Диагноз" value={form.diagnosisName} onChange={(e) => set({ diagnosisName: e.target.value })} />
              </div>
            </div>
            <Textarea label="Жалобы" value={form.complaints} onChange={(e) => set({ complaints: e.target.value })} />
            <Textarea label="Анамнез" value={form.anamnesis} onChange={(e) => set({ anamnesis: e.target.value })} />
            <Textarea label="Объективный статус" value={form.objective} onChange={(e) => set({ objective: e.target.value })} />
            <Textarea label="Рекомендации и заключение" value={form.recommendations} onChange={(e) => set({ recommendations: e.target.value })} />
          </div>
        </Card>

        {protocol ? (
          <Card title={`Протокол: ${protocol.title}`}>
            <p className="text-sm text-muted">{protocol.data.summary}</p>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              <div>
                <div className="text-xs font-bold uppercase text-muted">Диагностические критерии</div>
                <ul className="list-disc pl-5 text-sm">{protocol.data.criteria.map((c: string) => <li key={c}>{c}</li>)}</ul>
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-muted">Назначить обследования (1 клик)</div>
                {protocol.data.labOrders.map((l: string) => (
                  <label key={l} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.labOrders.includes(l)} onChange={(e) => set({ labOrders: e.target.checked ? [...form.labOrders, l] : form.labOrders.filter((x) => x !== l) })} />
                    {l}
                  </label>
                ))}
              </div>
            </div>
            <div className="mt-3 text-xs font-bold uppercase text-muted">Лечение по протоколу</div>
            <div className="mt-1 flex flex-wrap gap-2">
              {protocol.data.treatment.map((t: Rx) => {
                const added = form.prescriptions.some((p) => p.drug === t.drug);
                const allergy = ehr.data?.patient.allergies.find((al: string) => t.drug.toLowerCase().includes(al.toLowerCase().slice(0, 5)));
                return (
                  <Button key={t.drug} size="sm" variant={added ? "success" : "outline"} disabled={added} onClick={() => set({ prescriptions: [...form.prescriptions, t] })}>
                    <Plus size={14} /> {t.drug} {t.dosage}{allergy ? " ⚠ аллергия!" : ""}
                  </Button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted">Содержимое протоколов упрощено для демонстрации и не является медицинской рекомендацией.</p>
          </Card>
        ) : null}

        <Card title="Назначения" action={<Button size="sm" variant="outline" onClick={() => set({ prescriptions: [...form.prescriptions, { drug: "", dosage: "", schedule: "", durationDays: 7 }] })}><Plus size={14} /> Добавить</Button>}>
          {form.prescriptions.length ? (
            <div className="space-y-2">
              {form.prescriptions.map((p, i) => (
                <div key={i} className="grid grid-cols-[2fr_1fr_2fr_80px_40px] items-end gap-2">
                  {(["drug", "dosage", "schedule"] as const).map((k) => (
                    <Input key={k} label={i === 0 ? { drug: "Препарат", dosage: "Доза", schedule: "Схема приёма" }[k] : undefined} value={p[k]} onChange={(e) => set({ prescriptions: form.prescriptions.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })} />
                  ))}
                  <Input label={i === 0 ? "Дней" : undefined} type="number" min={1} value={p.durationDays} onChange={(e) => set({ prescriptions: form.prescriptions.map((x, j) => (j === i ? { ...x, durationDays: Number(e.target.value) || 1 } : x)) })} />
                  <Button variant="ghost" aria-label="Удалить назначение" onClick={() => set({ prescriptions: form.prescriptions.filter((_, j) => j !== i) })}><Trash2 size={16} /></Button>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted">Назначений нет. Добавьте вручную или из протокола.</p>}
          {form.labOrders.length ? <p className="mt-3 text-sm"><b>Направления:</b> {form.labOrders.join(", ")}</p> : null}
        </Card>

        <Card>
          <ErrorBox error={sign.error} />
          {!confirm ? (
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => save.mutate()} disabled={save.isPending}><Save size={16} /> Сохранить черновик</Button>
              <Button variant="success" onClick={() => setConfirm(true)} disabled={!form.diagnosisCode || !form.diagnosisName}>Подписать и завершить приём</Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm">
                Подписать запись о приёме? После подписания запись нельзя перезаписать — только оформить исправление с указанием причины. Пациент увидит заключение, {form.prescriptions.length} назнач. и {form.labOrders.length} направл.
              </p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setConfirm(false)}>Вернуться к редактированию</Button>
                <Button variant="success" onClick={() => sign.mutate()} disabled={sign.isPending}>{sign.isPending ? "Ждём подтверждения сервера…" : "Да, подписать"}</Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
