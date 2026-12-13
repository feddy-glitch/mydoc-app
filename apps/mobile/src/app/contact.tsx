import { router } from 'expo-router';
import { Linking } from 'react-native';
import { Btn, Card, Loading, Row, Screen, Txt } from '../components/ui';
import { useApi, useApp } from '../lib/app';
import { openRoute } from '../lib/maps';

export default function Contact() {
  const { t } = useApp();
  const q = useApi<any>('/me/profile', 'profile');
  const clinic = q.data?.attachedClinic;
  const real = useApi<any[]>(clinic ? `/catalog/facilities?city=${encodeURIComponent(clinic.city)}` : null);
  return (
    <Screen title={t('contactClinic')}>
      {!q.data ? <Loading /> : clinic ? (
        <>
          <Txt size={22} weight="800">{clinic.name}</Txt>
          <Txt muted style={{ marginBottom: 12 }}>{clinic.description}</Txt>
          {clinic.branches.map((b: any) => (
            <Card key={b.id}>
              <Txt size={18} weight="800">{b.name}</Txt>
              <Txt>{b.address}</Txt>
              <Txt muted>{b.workHours}</Txt>
              <Btn title={`${t('call')}: ${b.phone}`} icon="call-outline" style={{ marginTop: 10 }} onPress={() => Linking.openURL(`tel:${b.phone.replace(/\s/g, '')}`)} />
              <Btn title={t('route')} icon="navigate-outline" variant="outline" style={{ marginTop: 8 }} onPress={() => openRoute(b)} />
            </Card>
          ))}
          {real.data?.length ? <Row icon="business-outline" title={t('facilities')} subtitle={t('noOnlineBooking')} onPress={() => router.push({ pathname: '/facilities', params: { city: clinic.city } })} /> : null}
        </>
      ) : <Txt>Вы не прикреплены к клинике.</Txt>}
    </Screen>
  );
}
