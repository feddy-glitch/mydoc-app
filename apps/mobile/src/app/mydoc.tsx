import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Badge, Btn, Chip, Confirm, Empty, ErrorView, H2, Loading, Row, Screen, Txt } from '../components/ui';
import { send } from '../lib/api';
import { useApi, useApp } from '../lib/app';
import { fmtDay } from '../lib/format';

/** Каталог действующей системы MyDoc: филиал → услуга → врач → время → запись на тестовом сервере */
export default function MyDocCatalog() {
  const { t, c, settings, invalidate } = useApp();
  const status = useApi<{ canBook: boolean }>('/mydoc/status');
  const [time, setTime] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [branch, setBranch] = useState<any>(null);
  const [service, setService] = useState<any>(null);
  const [staff, setStaff] = useState<any>(null);
  const [date, setDate] = useState<string | null>(null);
  const ids = `branch=${branch?.id}&service=${service?.id}`;
  const step = staff ? 'day' : service ? 'staff' : branch ? 'services' : 'branches';
  const path = { branches: '/mydoc/branches', services: `/mydoc/services?branch=${branch?.id}`, staff: `/mydoc/staff?${ids}`, day: `/mydoc/day?${ids}&staff=${staff?.id}${date ? `&date=${date}` : ''}` }[step];
  const q = useApi<any>(path, `mydoc.${path}`);
  const d = q.data;
  const back = () => (setNote(null), staff ? (setStaff(null), setDate(null)) : service ? setService(null) : setBranch(null));
  const price = (x: any) => (x.minCost === x.maxCost ? `${x.maxCost} ₸` : `${x.minCost}–${x.maxCost} ₸`);
  // Успех показываем только после ответа MyDoc, поэтому без офлайн-очереди
  const book = async () => {
    const at = time!;
    setTime(null);
    setBusy(true);
    setNote(null);
    try {
      const r = await send('/mydoc/appointments', { branch: branch.id, service: service.id, staff: staff.id, date: d.date, time: at });
      setNote({ ok: true, text: `${t('mydocBooked')} №${r.id}: ${fmtDay(`${r.date}T00:00:00+05:00`, settings.lang)}, ${r.time}` });
      invalidate();
    } catch (e) {
      setNote({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title={t('mydocCatalog')}>
      <Confirm visible={!!time} text={`${t('confirmBooking')}: ${staff?.fullname}, ${d?.date ? fmtDay(`${d.date}T00:00:00+05:00`, settings.lang) : ''}, ${time}`} yes={t('confirmBooking')} no={t('back')} onYes={book} onNo={() => setTime(null)} />
      <View style={{ marginBottom: 8 }}><Badge label={t('mydocSource')} tone="info" icon="cloud-outline" /></View>
      <Txt muted style={{ marginBottom: 10 }}>{t(status.data?.canBook ? 'mydocCanBook' : 'mydocReadOnly')}</Txt>
      {branch ? (
        <>
          <Txt weight="700">{[branch.name, service?.name, staff?.fullname].filter(Boolean).join(' · ')}</Txt>
          <Btn title={t('back')} variant="ghost" icon="chevron-back" onPress={back} />
        </>
      ) : null}
      {q.error && !d ? <ErrorView error={q.error} onRetry={q.refetch} /> : note?.ok ? (
        <>
          {note ? <Txt weight="700" color={note.ok ? c.success : c.danger} style={{ marginBottom: 10 }}>{note.text}</Txt> : null}
          <Btn title={t('myAppointments')} variant="outline" onPress={() => router.replace('/(tabs)/appointments')} />
        </>
      ) : !d ? <Loading /> : step === 'day' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
            {d.available_dates.map((x: string) => <Chip key={x} label={fmtDay(`${x}T00:00:00+05:00`, settings.lang)} active={x === d.date} onPress={() => (setNote(null), setDate(x))} />)}
          </ScrollView>
          <H2>{t('mydocFree')}</H2>
          {note ? <Txt weight="700" color={note.ok ? c.success : c.danger} style={{ marginBottom: 10 }}>{note.text}</Txt> : null}
          {busy ? <Loading /> : d.times.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {d.times.map((x: string) => <Chip key={x} label={x} active={false} onPress={() => status.data?.canBook && setTime(x)} />)}
            </View>
          ) : <Empty text={t('mydocEmpty')} icon="calendar-outline" />}
        </>
      ) : d.length ? d.map((x: any) => (
        step === 'branches' ? <Row key={x.id} icon="business-outline" title={x.name} onPress={() => setBranch(x)} />
          : step === 'services' ? <Row key={x.id} icon="medkit-outline" title={x.name} subtitle={price(x)} onPress={() => setService(x)} />
            : <Row key={x.id} icon="person-outline" title={x.fullname} subtitle={[x.position, x.cost != null ? `${x.cost} ₸` : ''].filter(Boolean).join(' · ')} onPress={() => setStaff(x)} />
      )) : <Empty text={t('mydocEmpty')} />}
    </Screen>
  );
}
