import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { rawGet } from '../lib/api';
import { useApp } from '../lib/app';
import { addDays, dayIso, fmtShort, fmtTime, kzDate } from '../lib/format';
import { Btn, Card, Chip, Empty, Loading, Txt } from './ui';

/** Выбор дня и времени. Дни без свободного времени не показываются. */
export function SlotPicker({ doctorId, branchId, value, onPick }: { doctorId: string; branchId: string; value?: string; onPick: (start: string) => void }) {
  const { t, settings, revision } = useApp();
  const [days, setDays] = useState<{ date: string; count: number }[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slots, setSlots] = useState<any[] | null>(null);
  useEffect(() => {
    rawGet(`/catalog/doctors/${doctorId}/days?branchId=${branchId}`).then((d) => {
      setDays(d);
      setDay((cur) => cur ?? d[0]?.date ?? null);
    }).catch(() => setDays([]));
  }, [doctorId, branchId, revision]);
  useEffect(() => {
    if (!day) return;
    setSlots(null);
    rawGet(`/catalog/doctors/${doctorId}/slots?branchId=${branchId}&date=${day}`).then(setSlots).catch(() => setSlots([]));
  }, [day, doctorId, branchId, revision]); // revision: слоты обновятся, если врач изменил расписание
  if (!days) return <Loading />;
  if (!days.length) return <Empty text={t('noSlots')} icon="calendar-outline" />;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
        {days.map((d) => (
          <Chip key={d.date} label={fmtShort(dayIso(d.date), settings.lang)} active={d.date === day} onPress={() => setDay(d.date)} />
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {slots === null ? <Loading /> : slots.length ? slots.map((s) => (
          <Chip key={s.start} label={fmtTime(s.start, settings.lang)} active={value === s.start} onPress={() => onPick(s.start)} />
        )) : <Txt muted>{t('noSlots')}</Txt>}
      </View>
    </View>
  );
}

export function BookingResult({ result, onClose }: { result: { queued: boolean; appointmentId?: string }; onClose: () => void }) {
  const { t, c } = useApp();
  return (
    <Card style={{ borderColor: result.queued ? c.warning : c.success, borderWidth: 2, marginTop: 16 }}>
      <Txt size={24} weight="800" color={result.queued ? c.warning : c.success}>{result.queued ? t('bookingQueued') : `✓ ${t('bookingDone')}`}</Txt>
      {result.queued ? <Txt style={{ marginTop: 6 }}>{t('bookingQueuedText')}</Txt> : null}
      {result.appointmentId ? (
        <Btn title={t('showQr')} icon="qr-code-outline" onPress={() => router.replace({ pathname: '/appointment/[id]', params: { id: result.appointmentId! } })} style={{ marginTop: 12 }} />
      ) : null}
      <Btn title={t('myAppointments')} variant="outline" onPress={onClose} style={{ marginTop: 8 }} />
    </Card>
  );
}

export const todayKz = kzDate;
export const plusDays = addDays;
