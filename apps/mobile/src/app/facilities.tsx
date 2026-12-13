import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Badge, Btn, Card, Chip, Empty, ErrorView, Loading, Screen, Txt } from '../components/ui';
import { useApi, useApp } from '../lib/app';
import { fmtDate } from '../lib/format';
import { openRoute } from '../lib/maps';

const KINDS = ['hospital', 'polyclinic', 'center', 'emergency', 'private'] as const;

/** Настоящие медучреждения города из открытых источников: только адрес, телефон и маршрут, без записи */
export default function Facilities() {
  const { city } = useLocalSearchParams<{ city: string }>();
  const { t, settings } = useApp();
  const q = useApi<any[]>(`/catalog/facilities?city=${encodeURIComponent(city)}`, `facilities.${city}`);
  const [kind, setKind] = useState<(typeof KINDS)[number] | null>(null);
  const label = { hospital: t('kindHospital'), polyclinic: t('kindPolyclinic'), center: t('kindCenter'), emergency: t('kindEmergency'), private: t('kindPrivate') };
  const list = q.data?.filter((f) => !kind || f.kind === kind).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  return (
    <Screen title={t('facilities')}>
      <Txt size={20} weight="800">{city}</Txt>
      <Txt muted style={{ marginBottom: 10 }}>{t('facilitiesHint')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {KINDS.map((k) => <Chip key={k} label={label[k]} active={kind === k} onPress={() => setKind(kind === k ? null : k)} />)}
      </View>
      {!list ? (q.loading ? <Loading /> : <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />) : list.length ? list.map((f) => (
        <Card key={f.id}>
          <Txt size={18} weight="800">{f.name}</Txt>
          <Txt>{f.address}</Txt>
          <View style={{ marginTop: 8 }}><Badge label={t('noOnlineBooking')} icon="information-circle-outline" /></View>
          {f.phones.map((p: string) => <Btn key={p} title={`${t('call')}: ${p.replace(/-/g, '\u2011').replace(/ /g, '\u00a0')}`} icon="call-outline" variant="outline" style={{ marginTop: 10 }} onPress={() => Linking.openURL(`tel:${p.replace(/[^\d+]/g, '')}`)} />)}
          <Btn title={t('route')} icon="navigate-outline" variant="ghost" onPress={() => openRoute({ ...f, address: `${f.city}, ${f.address}` })} />
        </Card>
      )) : <Empty text={t('noFacilities')} icon="business-outline" />}
      {q.data?.length ? <Txt muted size={13}>{t('facilitiesSource')} {fmtDate(q.data[0].verifiedAt, settings.lang)}. © OpenStreetMap</Txt> : null}
    </Screen>
  );
}
