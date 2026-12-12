import { router, useLocalSearchParams } from 'expo-router';
import { AppointmentCard } from '../../components/appointment';
import { BigButton, Card, Empty, H2, Loading, Row, Screen, Txt } from '../../components/ui';
import { useApi, useApp } from '../../lib/app';
import { fmtDate, isUpcoming } from '../../lib/format';

export default function RelativePatient() {
  const { patientId, name, perms } = useLocalSearchParams<{ patientId: string; name: string; perms: string }>();
  const { t, c, settings } = useApp();
  const p = (perms ?? '').split(',');
  const appts = useApi<any[]>(p.includes('view_appointments') ? `/appointments/mine?patientId=${patientId}` : null);
  const docs = useApi<any[]>(p.includes('view_shared_documents') ? `/patients/${patientId}/shared-documents` : null);
  return (
    <Screen title={name}>
      <Card style={{ backgroundColor: c.primarySoft }}><Txt size={14}>🔒 {t('noFullAccess')}</Txt></Card>
      {p.includes('book') ? <BigButton icon="add-circle-outline" title={t('bookFor')} onPress={() => router.push({ pathname: '/book', params: { patientId, patientName: name } })} /> : null}
      {p.includes('view_appointments') ? (
        <>
          <H2>{t('theirAppointments')}</H2>
          {appts.loading && !appts.data ? <Loading /> : appts.data?.filter(isUpcoming).length ? appts.data.filter(isUpcoming).map((a) => <AppointmentCard key={a.id} a={a} />) : <Empty text={t('noUpcoming')} />}
        </>
      ) : null}
      {p.includes('view_shared_documents') ? (
        <>
          <H2>{t('theirDocuments')}</H2>
          {docs.data?.length ? docs.data.map((d) => <Row key={d.id} icon="document-text-outline" title={d.title} subtitle={fmtDate(d.date, settings.lang)} onPress={() => router.push({ pathname: '/document/[id]', params: { id: d.id } })} />) : <Empty text="—" />}
        </>
      ) : null}
    </Screen>
  );
}
