import { useState } from 'react';
import { View } from 'react-native';
import { Badge, Btn, Chip, Empty, ErrorView, H2, Loading, Row, Screen, Txt } from '../components/ui';
import { useApi, useApp } from '../lib/app';
import { fmtDay } from '../lib/format';

/** Каталог действующей системы MyDoc: филиал → услуга → врач → свободное время. Только просмотр */
export default function MyDocCatalog() {
  const { t, settings } = useApp();
  const [branch, setBranch] = useState<any>(null);
  const [service, setService] = useState<any>(null);
  const [staff, setStaff] = useState<any>(null);
  const [date, setDate] = useState<string | null>(null);
  const ids = `branch=${branch?.id}&service=${service?.id}`;
  const step = staff ? 'day' : service ? 'staff' : branch ? 'services' : 'branches';
  const path = { branches: '/mydoc/branches', services: `/mydoc/services?branch=${branch?.id}`, staff: `/mydoc/staff?${ids}`, day: `/mydoc/day?${ids}&staff=${staff?.id}${date ? `&date=${date}` : ''}` }[step];
  const q = useApi<any>(path, `mydoc.${path}`);
  const d = q.data;
  const back = () => (staff ? (setStaff(null), setDate(null)) : service ? setService(null) : setBranch(null));
  const price = (x: any) => (x.minCost === x.maxCost ? `${x.maxCost} ₸` : `${x.minCost}–${x.maxCost} ₸`);
  return (
    <Screen title={t('mydocCatalog')}>
      <View style={{ marginBottom: 8 }}><Badge label={t('mydocSource')} tone="info" icon="cloud-outline" /></View>
      <Txt muted style={{ marginBottom: 10 }}>{t('mydocReadOnly')}</Txt>
      {branch ? (
        <>
          <Txt weight="700">{[branch.name, service?.name, staff?.fullname].filter(Boolean).join(' · ')}</Txt>
          <Btn title={t('back')} variant="ghost" icon="chevron-back" onPress={back} />
        </>
      ) : null}
      {q.error && !d ? <ErrorView error={q.error} onRetry={q.refetch} /> : !d ? <Loading /> : step === 'day' ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {d.available_dates.map((x: string) => <Chip key={x} label={fmtDay(`${x}T00:00:00+05:00`, settings.lang)} active={x === d.date} onPress={() => setDate(x)} />)}
          </View>
          <H2>{t('mydocFree')}</H2>
          {d.slots.length ? d.slots.map((s: any) => <Row key={s.from_time} icon="time-outline" title={`${s.from_time}–${s.to_time}`} />) : <Empty text={t('mydocEmpty')} icon="calendar-outline" />}
        </>
      ) : d.length ? d.map((x: any) => (
        step === 'branches' ? <Row key={x.id} icon="business-outline" title={x.name} onPress={() => setBranch(x)} />
          : step === 'services' ? <Row key={x.id} icon="medkit-outline" title={x.name} subtitle={price(x)} onPress={() => setService(x)} />
            : <Row key={x.id} icon="person-outline" title={x.fullname} subtitle={[x.position, x.cost != null ? `${x.cost} ₸` : ''].filter(Boolean).join(' · ')} onPress={() => setStaff(x)} />
      )) : <Empty text={t('mydocEmpty')} />}
    </Screen>
  );
}
