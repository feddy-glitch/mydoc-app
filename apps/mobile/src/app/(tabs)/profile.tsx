import { router } from 'expo-router';
import { useState } from 'react';
import { Confirm, Row, Screen, Txt } from '../../components/ui';
import { useApi, useApp } from '../../lib/app';

export default function Profile() {
  const { t, logout, user } = useApp();
  const profile = useApi<any>('/me/profile', 'profile');
  const [ask, setAsk] = useState(false);
  const p = profile.data?.patient;
  return (
    <Screen title={t('tabProfile')}>
      <Txt size={22} weight="800">{user?.fullName}</Txt>
      {p ? <Txt muted>{t('iin')} {p.iin} · {p.phone}{p.bloodType ? ` · ${p.bloodType}` : ''}</Txt> : null}
      {p?.allergies?.length ? <Txt weight="700" style={{ marginTop: 6 }}>⚠ {t('allergy')}: {p.allergies.join(', ')}</Txt> : null}
      <Txt style={{ marginBottom: 16 }} muted>{profile.data?.attachedClinic ? `${t('attachment')}: ${profile.data.attachedClinic.name}` : ''}</Txt>
      <Row icon="settings-outline" title={t('settings')} subtitle={`${t('simpleMode')}, ${t('language')}, ${t('theme')}`} onPress={() => router.push('/settings')} />
      <Row icon="medkit-outline" title={t('myDoctors')} onPress={() => router.push('/doctors')} />
      <Row icon="people-outline" title={t('relatives')} onPress={() => router.push('/relatives')} />
      <Row icon="notifications-outline" title={t('notifications')} onPress={() => router.push('/notifications')} />
      <Row icon="call-outline" title={t('contactClinic')} onPress={() => router.push('/contact')} />
      <Row icon="help-buoy-outline" title={t('help')} onPress={() => router.push('/help')} />
      <Row icon="log-out-outline" tone="danger" title={t('logout')} onPress={() => setAsk(true)} />
      <Confirm visible={ask} text={t('logoutConfirm')} yes={t('logout')} no={t('cancel')} danger onYes={async () => { setAsk(false); await logout(); router.replace('/login'); }} onNo={() => setAsk(false)} />
    </Screen>
  );
}
