import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { SlotPicker } from '../../../components/booking';
import { StaffClinicPicker, useStaffClinic } from '../../../components/clinic';
import { Badge, Btn, CacheNote, Card, Confirm, Empty, ErrorView, H2, Loading, Screen, Segmented, Txt } from '../../../components/ui';
import { send } from '../../../lib/api';
import { useApi, useApp } from '../../../lib/app';
import { addDays, APPT_LABEL, dayIso, fmtDay, fmtTime, kzDate } from '../../../lib/format';

const iso = (d: string) => new Date(`${d}T00:00:00+05:00`).toISOString();
const monday = (d: string) => addDays(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Расписание врача: день или неделя, статусы и действия по записи */
export default function StaffSchedule() {
  const { c, user, logout, invalidate } = useApp();
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [date, setDate] = useState(kzDate());
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ text: string; yes: string; danger?: boolean; run: () => void } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const from = mode === 'week' ? monday(date) : date;
  const days = mode === 'week' ? 7 : 1;
  const { clinic, ...cl } = useStaffClinic();
  const q = useApi<any[]>(clinic ? `/appointments/schedule?clinicId=${clinic.id}&from=${iso(from)}&to=${iso(addDays(from, days))}` : null, `staff.schedule.${clinic?.id}.${mode}.${from}`);

  // Действия врача не ставятся в офлайн-очередь: статус меняется только после ответа сервера
  const act = async (path: string, body: object, then?: () => void) => {
    setAsk(null);
    setErr(null);
    setBusy(true);
    try {
      await send(path, body);
      setMoving(null);
      setOpen(null);
      then?.();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      invalidate();
    }
  };

  const card = (a: any) => {
    const st = APPT_LABEL[a.status];
    const visit = () => router.push({ pathname: '/staff/visit/[id]', params: { id: a.id } });
    return (
      <Card key={a.id} style={a.status === 'IN_PROGRESS' ? { borderColor: c.primary, borderWidth: 2 } : undefined}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
          <Txt size={22} weight="800" color={c.primary}>{fmtTime(a.start)}</Txt>
          <Badge label={a.status === 'CHECKED_IN' ? `В очереди${a.queueNumber ? ` № ${a.queueNumber}` : ''}` : st.ru} tone={st.tone} icon={st.icon} />
        </View>
        <Txt size={18} weight="700">{a.patient.fullName}</Txt>
        {a.reason ? <Txt>{a.reason}</Txt> : null}
        <Txt muted size={14}>{a.branch.name}</Txt>
        {a.patient.allergies?.length ? <Txt weight="700" color={c.danger}>Аллергия: {a.patient.allergies.join(', ')}</Txt> : null}
        <Btn title={open === a.id ? 'Скрыть действия' : 'Действия'} variant="ghost" icon={open === a.id ? 'chevron-up' : 'chevron-down'} onPress={() => { setOpen(open === a.id ? null : a.id); setMoving(null); }} />
        {open === a.id ? (
          <View style={{ gap: 8 }}>
            {a.status === 'CONFIRMED' ? <Btn title="Пациент пришёл" icon="log-in-outline" loading={busy} onPress={() => act('/appointments/check-in', { code: a.checkInCode })} /> : null}
            {['CONFIRMED', 'CHECKED_IN'].includes(a.status) ? <Btn title="Начать приём" icon="play-outline" variant="outline" loading={busy} onPress={() => act(`/appointments/${a.id}/start`, { version: a.version }, visit)} /> : null}
            {a.status === 'IN_PROGRESS' ? <Btn title="Продолжить приём" icon="create-outline" onPress={visit} /> : null}
            {a.status === 'CANCELLED' ? null : <Btn title="Карта пациента" icon="folder-open-outline" variant="outline" onPress={() => router.push({ pathname: '/staff/patient/[id]', params: { id: a.patient.id } })} />}
            {['CONFIRMED', 'PENDING_CONFIRMATION'].includes(a.status) ? <Btn title="Перенести" icon="calendar-outline" variant="outline" onPress={() => setMoving(moving ? null : a.id)} /> : null}
            {moving === a.id ? (
              <SlotPicker doctorId={a.doctorId} branchId={a.branchId} onPick={(start) => setAsk({ text: `Перенести приём на ${fmtDay(start)}, ${fmtTime(start)}? Пациент получит уведомление.`, yes: 'Перенести', run: () => act(`/appointments/${a.id}/reschedule`, { start, version: a.version }) })} />
            ) : null}
            {['CONFIRMED', 'CHECKED_IN'].includes(a.status) ? <Btn title="Неявка" icon="alert-circle-outline" variant="outline" color={c.danger} onPress={() => setAsk({ text: `Отметить неявку: ${a.patient.fullName}, ${fmtTime(a.start)}?`, yes: 'Отметить неявку', danger: true, run: () => act(`/appointments/${a.id}/no-show`, { version: a.version }) })} /> : null}
          </View>
        ) : null}
      </Card>
    );
  };

  return (
    <Screen back={false}>
      <Txt size={24} weight="800">{user?.fullName}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
        <Btn title="Настройки" variant="ghost" icon="settings-outline" onPress={() => router.push('/settings')} />
        <Btn title="Выйти" variant="ghost" icon="log-out-outline" color={c.danger} onPress={() => setAsk({ text: 'Выйти из аккаунта врача? Данные пациентов на телефоне будут удалены.', yes: 'Выйти', danger: true, run: async () => { setAsk(null); await logout(); router.replace('/login'); } })} />
      </View>
      <StaffClinicPicker />
      <Segmented value={mode} onChange={setMode} options={[{ value: 'day', label: 'День' }, { value: 'week', label: 'Неделя' }]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn title="←" variant="outline" onPress={() => setDate(addDays(date, -days))} />
        <View style={{ flex: 1 }}><Btn title="Сегодня" variant={date === kzDate() ? 'primary' : 'outline'} onPress={() => setDate(kzDate())} /></View>
        <Btn title="→" variant="outline" onPress={() => setDate(addDays(date, days))} />
      </View>
      <CacheNote at={q.fromCache ? q.at : undefined} />
      {err ? <ErrorView error={err} /> : null}
      {!q.data ? (cl.error && !clinic ? <ErrorView error={cl.error} onRetry={cl.refetch} /> : q.loading ? <Loading /> : <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />) : Array.from({ length: days }, (_, i) => addDays(from, i)).map((d) => {
        const rows = q.data!.filter((a) => kzDate(new Date(a.start)) === d);
        return (
          <View key={d}>
            <H2>{fmtDay(dayIso(d))}</H2>
            {rows.length ? rows.map(card) : mode === 'day' ? <Empty text="На этот день записей нет" icon="calendar-outline" /> : <Txt muted>Записей нет</Txt>}
          </View>
        );
      })}
      <Confirm visible={!!ask} text={ask?.text ?? ''} yes={ask?.yes ?? ''} no="Назад" danger={ask?.danger} onYes={() => ask?.run()} onNo={() => setAsk(null)} />
    </Screen>
  );
}
