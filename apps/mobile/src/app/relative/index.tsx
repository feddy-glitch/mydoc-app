import { router } from 'expo-router';
import { useState } from 'react';
import { Confirm, Btn, Card, Empty, ErrorView, Field, Loading, Row, Screen, Txt } from '../../components/ui';
import { send } from '../../lib/api';
import { useApi, useApp } from '../../lib/app';

/** Главный экран родственника: только те люди и полномочия, что выдали сами пациенты */
export default function RelativeHome() {
  const { t, user, logout, invalidate } = useApp();
  const q = useApi<any[]>('/delegations');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  return (
    <Screen title={`${t('hello')}, ${user?.fullName.split(' ')[0]}`} back={false}>
      <Txt size={20} weight="800" style={{ marginBottom: 8 }}>{t('myPeople')}</Txt>
      {q.loading && !q.data ? <Loading /> : q.data?.length ? q.data.map((d) => (
        <Row key={d.id} icon="person-outline" title={d.patient.fullName} subtitle={d.permissions.length + ' разрешения'} onPress={() => router.push({ pathname: '/relative/[patientId]', params: { patientId: d.patientId, name: d.patient.fullName, perms: d.permissions.join(',') } })} />
      )) : <Empty text="—" icon="people-outline" />}
      <Card style={{ marginTop: 12 }}>
        <Txt weight="800" style={{ marginBottom: 8 }}>{t('acceptInvite')}</Txt>
        <Field label={t('inviteCode')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
        {err ? <ErrorView error={err} /> : null}
        <Btn title={t('accept')} disabled={code.length !== 6} onPress={async () => { setErr(null); try { await send('/delegations/accept', { inviteCode: code }); setCode(''); invalidate(); } catch (e) { setErr((e as Error).message); } }} />
      </Card>
      <Row icon="medkit-outline" title={t('myDoctors')} onPress={() => router.push('/doctors')} />
      <Row icon="notifications-outline" title={t('notifications')} onPress={() => router.push('/notifications')} />
      <Row icon="settings-outline" title={t('settings')} onPress={() => router.push('/settings')} />
      <Row icon="log-out-outline" tone="danger" title={t('logout')} onPress={() => setAsk(true)} />
      <Confirm visible={ask} text={t('logoutConfirm')} yes={t('logout')} no={t('cancel')} danger onYes={async () => { setAsk(false); await logout(); router.replace('/login'); }} onNo={() => setAsk(false)} />
    </Screen>
  );
}
