import { useState } from 'react';
import { View } from 'react-native';
import { StaffClinicPicker, useStaffClinic } from '../../../components/clinic';
import { Badge, Btn, Card, ErrorView, Loading, Screen, Txt } from '../../../components/ui';
import { send } from '../../../lib/api';
import { useApi, useApp } from '../../../lib/app';
import { fmtMinutes, fmtWeekday } from '../../../lib/format';

const STEP = 30;

/** Рабочие часы врача. Подписчики графика получают уведомление об изменении */
export default function StaffHours() {
  const { c, invalidate } = useApp();
  const { clinic, ...cl } = useStaffClinic();
  const q = useApi<any[]>(clinic ? `/doctor/schedule-rules?clinicId=${clinic.id}` : null, `staff.hours.${clinic?.id}`);
  const [edit, setEdit] = useState<{ id: string; startMinute: number; endMinute: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const save = async (id: string, body: object) => {
    setErr(null);
    setBusy(true);
    try {
      await send(`/doctor/schedule-rules/${id}`, body, 'PATCH');
      setEdit(null);
      invalidate();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const stepper = (label: string, key: 'startMinute' | 'endMinute') => {
    const set = (v: number) => setEdit({ ...edit!, [key]: Math.min(1440, Math.max(0, v)) });
    return (
      <View style={{ marginTop: 8 }}>
        <Txt weight="700" muted>{label}</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Btn title="−30" variant="outline" onPress={() => set(edit![key] - STEP)} />
          <Txt size={24} weight="800">{fmtMinutes(edit![key])}</Txt>
          <Btn title="+30" variant="outline" onPress={() => set(edit![key] + STEP)} />
        </View>
      </View>
    );
  };

  return (
    <Screen title="Мои часы" back={false}>
      <StaffClinicPicker />
      <Txt muted style={{ marginBottom: 10 }}>Свободное время у пациентов меняется сразу, а подписчики вашего графика получают уведомление. Уже созданные записи не удаляются.</Txt>
      {err ? <ErrorView error={err} /> : null}
      {!q.data ? (cl.error && !clinic ? <ErrorView error={cl.error} onRetry={cl.refetch} /> : q.loading ? <Loading /> : <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />) : q.data.map((r) => (
        <Card key={r.id} style={edit?.id === r.id ? { borderColor: c.primary, borderWidth: 2 } : undefined}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
            <Txt size={18} weight="800">{fmtWeekday(r.weekday)}</Txt>
            <Badge label={r.isActive ? 'Приём ведётся' : 'Закрыто'} tone={r.isActive ? 'success' : 'neutral'} icon={r.isActive ? 'checkmark' : 'close'} />
          </View>
          <Txt size={20} weight="800" color={c.primary}>{fmtMinutes(r.startMinute)}–{fmtMinutes(r.endMinute)}</Txt>
          <Txt muted>{r.branch.name}{r.room ? `, каб. ${r.room.number}` : ''}</Txt>
          {edit?.id === r.id ? (
            <>
              {stepper('Начало', 'startMinute')}
              {stepper('Окончание', 'endMinute')}
              <Btn title="Сохранить" style={{ marginTop: 12 }} loading={busy} disabled={edit!.endMinute <= edit!.startMinute} onPress={() => save(r.id, { startMinute: edit!.startMinute, endMinute: edit!.endMinute })} />
              <Btn title={r.isActive ? 'Закрыть приём в эти часы' : 'Открыть приём'} variant="outline" color={r.isActive ? c.danger : undefined} style={{ marginTop: 8 }} loading={busy} onPress={() => save(r.id, { isActive: !r.isActive })} />
              <Btn title="Отмена" variant="ghost" onPress={() => setEdit(null)} />
            </>
          ) : <Btn title="Изменить" variant="ghost" icon="create-outline" onPress={() => setEdit({ id: r.id, startMinute: r.startMinute, endMinute: r.endMinute })} />}
        </Card>
      ))}
    </Screen>
  );
}
