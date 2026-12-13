import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Badge, Btn, Card, Chip, ErrorView, Field, Loading, Screen, Txt } from '../../../components/ui';
import { rawGet, send } from '../../../lib/api';
import { useApp } from '../../../lib/app';
import { fmtDay, fmtTime } from '../../../lib/format';

const EMPTY = { complaints: '', anamnesis: '', objective: '', diagnosisCode: '', diagnosisName: '', recommendations: '', protocolId: undefined as string | undefined };
type Form = typeof EMPTY;
const pick = (d: any): Form => ({
  complaints: d.complaints, anamnesis: d.anamnesis, objective: d.objective, diagnosisCode: d.diagnosisCode, diagnosisName: d.diagnosisName,
  recommendations: d.recommendations, protocolId: d.protocolId ?? undefined,
});

/** Упрощённый приём: протокол, жалобы, заключение и черновик. Подпись (ЭЦП) и назначения — в Web-панели */
export default function StaffVisit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useApp();
  const [data, setData] = useState<{ a: any; protocols: any[]; signed: boolean } | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [state, setState] = useState<'clean' | 'dirty' | 'saving' | 'saved'>('clean');
  const [err, setErr] = useState<string | null>(null);
  const version = useRef<number | undefined>(undefined);
  const live = useRef({ form, state });
  live.current = { form, state };

  const load = useCallback(async () => {
    setErr(null);
    try {
      const a = await rawGet(`/appointments/${id}`);
      const [draft, protocols] = await Promise.all([rawGet(`/appointments/${id}/draft`), rawGet(`/catalog/protocols?specialtyId=${a.doctor.specialtyId}`)]);
      version.current = draft?.version;
      setForm(draft ? pick(draft) : { ...EMPTY, complaints: a.reason ?? '' });
      setState('clean');
      setData({ a, protocols, signed: !!draft && draft.status !== 'DRAFT' });
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [id]);
  useEffect(() => void load(), [load]);

  const save = useCallback(async () => {
    const sent = live.current.form;
    setState('saving');
    setErr(null);
    try {
      const v = await send('/visits/draft', { appointmentId: id, ...sent, version: version.current });
      version.current = v.version;
      setState(live.current.form === sent ? 'saved' : 'dirty');
    } catch (e) {
      setErr(`Черновик не сохранён: ${(e as Error).message}`);
      setState('clean'); // повтор — после новой правки или по кнопке
    }
  }, [id]);
  // Автосохранение через 2 секунды после последней правки; следующее ждёт ответа на предыдущее
  useEffect(() => {
    if (state !== 'dirty') return;
    const timer = setTimeout(save, 2000);
    return () => clearTimeout(timer);
  }, [form, state, save]);
  // Ушли с экрана раньше таймера — дописываем последнюю правку
  useEffect(() => () => {
    if (live.current.state === 'dirty') send('/visits/draft', { appointmentId: id, ...live.current.form, version: version.current }).catch(() => undefined);
  }, [id]);

  const set = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    if (live.current.state !== 'saving') setState('dirty');
  };

  if (!data) return <Screen title="Приём">{err ? <ErrorView error={err} onRetry={load} /> : <Loading />}</Screen>;
  const { a, protocols, signed } = data;
  const apply = (p: any) => {
    const tpl = p.data.template;
    set({
      protocolId: p.id, diagnosisCode: p.data.diagnosis.code, diagnosisName: p.data.diagnosis.name,
      complaints: form.complaints || tpl.complaints, anamnesis: form.anamnesis || tpl.anamnesis,
      objective: form.objective || tpl.objective, recommendations: form.recommendations || tpl.recommendations,
    });
  };
  return (
    <Screen title={a.patient.fullName}>
      <Txt muted>{fmtDay(a.start)}, {fmtTime(a.start)} · {a.branch.name}</Txt>
      <Btn title="Карта пациента" icon="folder-open-outline" variant="ghost" onPress={() => router.push({ pathname: '/staff/patient/[id]', params: { id: a.patientId } })} />
      {signed ? <Card><Badge label="Приём уже подписан" tone="success" icon="checkmark-circle-outline" /><Txt style={{ marginTop: 8 }}>Исправления оформляются в Web-панели с указанием причины.</Txt></Card> : (
        <>
          <Txt weight="800" style={{ marginBottom: 8 }}>Протокол</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {protocols.map((p) => <Chip key={p.id} label={p.title} active={form.protocolId === p.id} onPress={() => apply(p)} />)}
            {protocols.length ? null : <Txt muted>Для вашей специальности протоколов нет</Txt>}
          </View>
          {form.diagnosisCode ? <Txt weight="700" style={{ marginBottom: 12 }}>Диагноз: {form.diagnosisCode} {form.diagnosisName}</Txt> : null}
          <Field label="Жалобы" value={form.complaints} onChangeText={(complaints) => set({ complaints })} multiline />
          <Field label="Заключение и рекомендации" value={form.recommendations} onChangeText={(recommendations) => set({ recommendations })} multiline />
          {err ? <ErrorView error={err} /> : null}
          <Txt muted style={{ marginBottom: 8 }}>{state === 'saving' ? 'Сохраняем черновик…' : state === 'saved' ? '✓ Черновик сохранён на сервере' : state === 'dirty' ? 'Есть несохранённые изменения' : 'Черновик виден только вам'}</Txt>
          <Btn title="Сохранить черновик" icon="save-outline" loading={state === 'saving'} onPress={save} />
          {err ? <Btn title="Загрузить версию с сервера" variant="outline" style={{ marginTop: 8 }} onPress={load} /> : null}
          <Card style={{ marginTop: 12, backgroundColor: c.primarySoft }}>
            <Txt weight="800">Подпись — в Web-панели (ЭЦП)</Txt>
            <Txt>Там же назначения, анализы и полный протокол приёма. Черновик откроется в том виде, в каком вы его сохранили.</Txt>
          </Card>
        </>
      )}
    </Screen>
  );
}
