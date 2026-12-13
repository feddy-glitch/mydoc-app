import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SlotPicker } from '../../components/booking';
import { Badge, Btn, Card, Confirm, ErrorView, Loading, Screen, Txt } from '../../components/ui';
import { mutate } from '../../lib/api';
import { useApi, useApp } from '../../lib/app';
import { APPT_LABEL, fmtDay, fmtTime } from '../../lib/format';
import { openRoute } from '../../lib/maps';

export default function AppointmentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, c, settings, invalidate, pending, user } = useApp();
  const q = useApi<any>(`/appointments/${id}`, `appt.${id}`);
  const [askCancel, setAskCancel] = useState(false);
  const [resched, setResched] = useState(false);
  const [newStart, setNewStart] = useState<string | undefined>();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const a = q.data;

  const act = async (path: string, body: object, title: string) => {
    setErr(null);
    try {
      const r = await mutate(path, body, title);
      setMsg(r.queued ? t('actionQueuedText') : null);
      invalidate();
      return !r.queued;
    } catch (e) {
      setErr((e as Error).message);
      return false;
    }
  };

  if (q.loading && !a) return <Screen title={t('appointment')}><Loading /></Screen>;
  if (!a) return <Screen title={t('appointment')}><ErrorView error={q.error ?? '—'} onRetry={q.refetch} /></Screen>;
  const st = APPT_LABEL[a.status];
  const queuedOps = pending.filter((o) => o.path.startsWith(`/appointments/${a.id}/`));
  const active = !queuedOps.length && ['CONFIRMED', 'PENDING_CONFIRMATION'].includes(a.status) && new Date(a.start).getTime() > Date.now();

  return (
    <Screen title={t('appointment')}>
      <Card>
        <Badge label={st[settings.lang]} tone={st.tone} icon={st.icon} />
        {queuedOps.map((o) => (
          <View key={o.id} style={{ marginTop: 6 }}><Badge label={`${t('pendingAction')}: ${o.title}`} tone="warning" icon="sync-outline" /></View>
        ))}
        <Txt size={22} weight="800" style={{ marginTop: 8 }}>{fmtDay(a.start, settings.lang)}</Txt>
        <Txt size={30} weight="800" color={c.primary}>{fmtTime(a.start, settings.lang)}</Txt>
        <Txt size={18} weight="700" style={{ marginTop: 6 }}>{a.doctor.specialty.name}</Txt>
        <Txt>{a.doctor.fullName}</Txt>
        <Txt muted>{a.branch.clinic.name} · {a.branch.name}</Txt>
        <Txt muted>{a.branch.address}</Txt>
      </Card>
      {msg && queuedOps.length ? <Card style={{ backgroundColor: c.warningSoft }}><Txt weight="700" color={c.warning}>{msg}</Txt></Card> : null}

      {a.queue ? (
        <Card style={{ borderColor: c.primary, borderWidth: 2 }}>
          <Txt size={18} weight="800">{t('queue')}</Txt>
          <Txt size={32} weight="800" color={c.primary}>{t('queueNumber')}: {a.queue.number}</Txt>
          <Txt size={18}>{t('queueAhead')}: {a.queue.ahead}</Txt>
        </Card>
      ) : null}

      {active || a.status === 'CHECKED_IN' ? (
        <Card style={{ alignItems: 'center' }}>
          <Txt weight="700" style={{ marginBottom: 12, textAlign: 'center' }}>{t('showQr')}</Txt>
          <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 12 }} accessible accessibilityLabel={`QR-код записи ${a.checkInCode}`}>
            <QRCode value={a.checkInCode} size={180} />
          </View>
          <Txt muted size={14} style={{ marginTop: 8 }}>{a.checkInCode}</Txt>
        </Card>
      ) : null}

      <View style={{ gap: 10 }}>
        <Btn title={t('route')} icon="navigate-outline" variant="outline" onPress={() => openRoute(a.branch)} />
        <Btn title={`${t('call')}: ${a.branch.clinic.phone || a.branch.phone}`} icon="call-outline" variant="outline" onPress={() => Linking.openURL(`tel:${(a.branch.phone || '').replace(/\s/g, '')}`)} />
        <Btn title={t('scheduleAndBook')} icon="calendar-outline" variant="outline" onPress={() => router.push({ pathname: '/doctor/[id]', params: { id: a.doctorId, ...(user?.role === 'RELATIVE' ? { patientId: a.patientId, patientName: a.patient.fullName } : {}) } })} />
        {active ? <Btn title={t('reschedule')} icon="swap-horizontal-outline" variant="outline" onPress={() => setResched(!resched)} /> : null}
        {active ? <Btn title={t('cancelAppointment')} icon="close-circle-outline" variant="danger" onPress={() => setAskCancel(true)} /> : null}
      </View>

      {resched ? (
        <Card style={{ marginTop: 12 }}>
          <Txt weight="700" style={{ marginBottom: 8 }}>{t('chooseTime')}</Txt>
          <SlotPicker doctorId={a.doctorId} branchId={a.branchId} value={newStart} onPick={setNewStart} />
          {newStart ? (
            <Btn
              title={`${t('reschedule')}: ${fmtDay(newStart, settings.lang)} ${fmtTime(newStart, settings.lang)}`}
              style={{ marginTop: 12 }}
              onPress={async () => {
                if (await act(`/appointments/${a.id}/reschedule`, { start: newStart, version: a.version }, t('reschedule'))) setResched(false);
              }}
            />
          ) : null}
        </Card>
      ) : null}
      {err ? <ErrorView error={err} /> : null}
      {a.status === 'COMPLETED' ? <Btn title={t('tabRecords')} variant="outline" style={{ marginTop: 10 }} onPress={() => router.push({ pathname: '/(tabs)/records', params: { tab: 'visits' } })} /> : null}

      <Confirm
        visible={askCancel}
        text={t('cancelConfirm')}
        yes={t('yesCancel')}
        no={t('noKeep')}
        danger
        onYes={async () => { setAskCancel(false); await act(`/appointments/${a.id}/cancel`, { version: a.version }, t('cancelAppointment')); }}
        onNo={() => setAskCancel(false)}
      />
    </Screen>
  );
}
