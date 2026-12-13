import { router } from 'expo-router';
import { Empty, ErrorView, Loading, Row, Screen } from '../components/ui';
import { useApi, useApp } from '../lib/app';
import { fmtDay, fmtTime } from '../lib/format';

/** Врачи, за графиком которых следит пользователь */
export default function MyDoctors() {
  const { t, settings } = useApp();
  const q = useApi<any[]>('/me/followed-doctors', 'follows');
  return (
    <Screen title={t('myDoctors')}>
      {!q.data ? (q.loading ? <Loading /> : <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />) : q.data.length ? q.data.map((f) => (
        <Row
          key={f.doctorId}
          icon={f.doctor.specialty.icon}
          title={f.doctor.fullName}
          subtitle={`${t('nearestTime')}: ${f.nextSlot ? `${fmtDay(f.nextSlot.start, settings.lang)}, ${fmtTime(f.nextSlot.start, settings.lang)}` : '—'}`}
          onPress={() => router.push({ pathname: '/doctor/[id]', params: { id: f.doctorId } })}
        />
      )) : <Empty text={t('noFollowed')} icon="medkit-outline" />}
    </Screen>
  );
}
