import { router, useLocalSearchParams } from 'expo-router';
import { StaffClinicPicker, useStaffClinic } from '../../../components/clinic';
import { Badge, CacheNote, Card, ErrorView, H2, Loading, Row, Screen, Txt } from '../../../components/ui';
import { useApi, useApp } from '../../../lib/app';
import { age, fmtDate } from '../../../lib/format';

const ARROW: Record<string, string> = { high: ' ↑', low: ' ↓' };

/** Медкарта для врача на одном экране: сначала аллергии и хронические болезни */
export default function StaffPatient() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useApp();
  const { clinic, list } = useStaffClinic();
  const q = useApi<any>(clinic ? `/patients/${id}/ehr?clinicId=${clinic.id}` : null, `staff.ehr.${clinic?.id}.${id}`);
  const e = q.data;
  if (!e) return <Screen title="Карта пациента"><StaffClinicPicker />{q.loading ? <Loading /> : <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />}</Screen>;
  const p = e.patient;
  const titles: string[] = [...new Set<string>(e.labs.map((l: any) => l.title))];
  const active = e.prescriptions.filter((x: any) => x.status === 'active');
  const none = (text: string) => <Txt muted>{text}</Txt>;
  return (
    <Screen title={p.fullName}>
      <StaffClinicPicker />
      <CacheNote at={q.fromCache ? q.at : undefined} />
      <Txt muted style={{ marginBottom: 10 }}>Возраст: {age(p.birthDate)} · {p.gender === 'F' ? 'жен.' : 'муж.'}{p.bloodType ? ` · ${p.bloodType}` : ''} · {p.phone}</Txt>
      <Card style={p.allergies.length ? { backgroundColor: c.dangerSoft, borderColor: c.danger } : undefined}>
        <Txt weight="800" color={p.allergies.length ? c.danger : undefined}>Аллергии: {p.allergies.join(', ') || 'не отмечены'}</Txt>
        <Txt weight="700" style={{ marginTop: 6 }}>Хронические: {p.chronic.join(', ') || 'нет'}</Txt>
        {p.surgeries.length ? <Txt style={{ marginTop: 6 }}>Операции: {p.surgeries.join(', ')}</Txt> : null}
      </Card>

      <Txt muted>Показаны только данные этой клиники: {clinic?.name}.{list.length > 1 ? ' Другую вашу клинику выберите выше.' : ''}</Txt>

      <H2>Анализы и динамика</H2>
      {titles.length ? titles.map((title) => {
        // Последний результат и сравнение с предыдущим таким же анализом
        const [last, ...older] = e.labs.filter((l: any) => l.title === title);
        const before = older.find((l: any) => l.status === 'READY');
        return (
          <Card key={title} onPress={() => router.push({ pathname: '/lab/[id]', params: { id: last.id } })} label={title}>
            <Txt weight="800">{title}</Txt>
            <Txt muted size={14}>{fmtDate(last.date)}</Txt>
            {last.status !== 'READY' ? <Badge label="Ждём результат" tone="warning" icon="time-outline" /> : last.values?.map((v: any) => {
              const prev = before?.values?.find((x: any) => x.name === v.name);
              return <Txt key={v.name} weight={v.flag === 'normal' ? '400' : '700'} color={v.flag === 'normal' ? undefined : c.danger}>{v.name}: {v.value} {v.unit}{ARROW[v.flag] ?? ''}{prev ? ` (было ${prev.value})` : ''}</Txt>;
            })}
            {last.status !== 'READY' && before ? <Txt muted>Прошлый результат: {fmtDate(before.date)}, {before.values.map((v: any) => `${v.name} ${v.value}${ARROW[v.flag] ?? ''}`).join(', ')}</Txt> : null}
            {last.conclusion ? <Txt muted numberOfLines={4}>{last.conclusion}</Txt> : null}
          </Card>
        );
      }) : none('Анализов нет')}

      <H2>Приёмы</H2>
      {e.visits.length ? e.visits.map((v: any) => (
        <Row key={v.id} icon="document-text-outline" title={`${v.diagnosisCode} ${v.diagnosisName}`} subtitle={`${fmtDate(v.date)} · ${e.doctors.find((d: any) => d.id === v.doctorId)?.fullName ?? ''}`} onPress={() => router.push({ pathname: '/visit/[id]', params: { id: v.id } })} />
      )) : none('Подписанных приёмов нет')}

      <H2>Принимает сейчас</H2>
      {active.length ? active.map((x: any) => <Row key={x.id} icon="medkit-outline" tone="success" title={`${x.drug} ${x.dosage}`} subtitle={`${x.schedule}, с ${fmtDate(x.startDate)}`} />) : none('Активных назначений нет')}

      <H2>Документы</H2>
      {e.documents.length ? e.documents.map((d: any) => (
        <Row key={d.id} icon="folder-outline" title={d.title} subtitle={`${fmtDate(d.date)} · ${d.issuedBy}`} onPress={() => router.push({ pathname: '/document/[id]', params: { id: d.id } })} />
      )) : none('Документов нет')}
    </Screen>
  );
}
