import { router } from 'expo-router';
import { useState } from 'react';
import { MyDocAppointments } from '../../components/mydoc';
import { AppointmentCard } from '../../components/appointment';
import { ClinicFilter } from '../../components/clinic';
import { Badge, Btn, CacheNote, Card, Empty, ErrorView, Loading, Screen, Segmented, Txt } from '../../components/ui';
import { discardOp } from '../../lib/api';
import { useApi, useApp } from '../../lib/app';
import { isUpcoming } from '../../lib/format';

const PAGE = 10;

export default function Appointments() {
  const { t, pending } = useApp();
  const [tab, setTab] = useState<'up' | 'past'>('up');
  const [limit, setLimit] = useState(PAGE);
  const q = useApi<any[]>('/appointments/mine', 'appointments');
  const [clinic, setClinic] = useState('');
  const all = (q.data ?? []).filter((a) => !clinic || a.branch.clinic.id === clinic);
  const list = tab === 'up' ? all.filter(isUpcoming) : all.filter((a) => !isUpcoming(a)).reverse();
  const queued = pending.filter((p) => p.path === '/appointments');

  return (
    <Screen title={t('myAppointments')}>
      <Btn title={t('book')} icon="add" onPress={() => router.push('/book')} style={{ marginBottom: 12 }} />
      <Segmented value={tab} onChange={(v) => { setTab(v); setLimit(PAGE); }} options={[{ value: 'up', label: t('upcoming') }, { value: 'past', label: t('past') }]} />
      <ClinicFilter clinics={(q.data ?? []).map((a) => a.branch.clinic)} value={clinic} onChange={(v) => { setClinic(v); setLimit(PAGE); }} />
      <CacheNote at={q.fromCache ? q.at : undefined} />
      {tab === 'up' && queued.map((op) => (
        <Card key={op.id}>
          <Badge label={t('pendingSync')} tone="warning" icon="cloud-upload-outline" />
          <Txt weight="700" style={{ marginTop: 6 }}>{op.title}</Txt>
          <Txt muted size={14}>{t('bookingQueuedText')}</Txt>
          <Btn title={t('cancel')} variant="ghost" onPress={() => discardOp(op.id)} />
        </Card>
      ))}
      {tab === 'up' ? <MyDocAppointments /> : null}
      {q.loading && !q.data ? <Loading /> : q.error && !q.data ? <ErrorView error={q.error} onRetry={q.refetch} /> : list.length ? (
        <>
          {list.slice(0, limit).map((a) => <AppointmentCard key={a.id} a={a} />)}
          {list.length > limit ? <Btn title={`Показать ещё (${list.length - limit})`} variant="outline" onPress={() => setLimit(limit + PAGE)} /> : null}
        </>
      ) : <Empty text={tab === 'up' ? t('noUpcoming') : '—'} icon="calendar-outline" />}
    </Screen>
  );
}
