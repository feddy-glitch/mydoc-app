import { router, useLocalSearchParams } from 'expo-router';
import { Btn, Card, ErrorView, Loading, Screen, Txt } from '../../components/ui';
import { explain } from '../../i18n/glossary';
import { useApi, useApp } from '../../lib/app';
import { fmtDate } from '../../lib/format';

export default function VisitDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, c, settings, user } = useApp();
  const q = useApi<any>(`/visits/${id}`, `visit.${id}`);
  const v = q.data;
  if (!v) return <Screen title={t('visits')}>{q.loading ? <Loading /> : <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />}</Screen>;
  const notes = explain(`${v.diagnosisName} ${v.recommendations} ${v.objective}`, settings.lang);
  return (
    <Screen title={fmtDate(v.date, settings.lang)}>
      <Txt size={18} weight="700">{v.doctor?.specialty?.name} · {v.doctor?.fullName}</Txt>
      <Txt muted>{v.branch?.clinic?.name} · {v.branch?.name}</Txt>
      <Card style={{ marginTop: 12 }}>
        <Txt weight="800">{t('doctorConclusion')}</Txt>
        <Txt style={{ marginTop: 8 }}><Txt weight="700">{t('diagnosis')}: </Txt>{v.diagnosisCode} {v.diagnosisName}</Txt>
        <Txt style={{ marginTop: 6 }}><Txt weight="700">{t('complaints')}: </Txt>{v.complaints}</Txt>
        <Txt style={{ marginTop: 6 }}><Txt weight="700">{t('recommendations')}: </Txt>{v.recommendations}</Txt>
        {v.status === 'AMENDED' ? <Txt muted size={13} style={{ marginTop: 6 }}>Запись исправлена врачом, история изменений сохранена.</Txt> : null}
      </Card>
      {v.prescriptions?.length ? (
        <Card>
          <Txt weight="800">{t('prescriptions')}</Txt>
          {v.prescriptions.map((p: any) => <Txt key={p.id} style={{ marginTop: 4 }}>• {p.drug} {p.dosage} — {p.schedule}</Txt>)}
        </Card>
      ) : null}
      {notes.length ? (
        <Card style={{ backgroundColor: c.primarySoft }}>
          <Txt weight="800">{t('whatDoesItMean')}</Txt>
          {notes.map((n) => <Txt key={n.term} style={{ marginTop: 6 }}><Txt weight="700">{n.term}</Txt> — {n.text}</Txt>)}
        </Card>
      ) : null}
      {user?.role === 'DOCTOR' ? null : <Btn title={t('scheduleAndBook')} icon="calendar-outline" variant="outline" onPress={() => router.push({ pathname: '/doctor/[id]', params: { id: v.doctorId } })} style={{ marginBottom: 10 }} />}
      <Txt muted size={13}>{t('explanationNote')}</Txt>
    </Screen>
  );
}
