import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { Switch, View } from 'react-native';
import { SlotPicker } from '../../components/booking';
import { Btn, Card, Chip, ErrorView, H2, Loading, Screen, Txt } from '../../components/ui';
import { send } from '../../lib/api';
import { useApi, useApp } from '../../lib/app';
import { fmtMinutes, fmtWeekday } from '../../lib/format';
import { openRoute } from '../../lib/maps';

const KINDS = ['hours', 'slots'] as const;
type Kind = (typeof KINDS)[number];

/** Врач: недельный график, подписка на изменения и запись на свободное время */
export default function DoctorScreen() {
  const { id, ...forWhom } = useLocalSearchParams<{ id: string; patientId?: string; patientName?: string }>();
  const { t, c, settings, user, invalidate } = useApp();
  const doctor = useApi<any>(`/catalog/doctors/${id}`, `doctor.${id}`);
  const rules = useApi<any[]>(`/catalog/doctors/${id}/schedule`, `doctor.${id}.schedule`);
  const follows = useApi<any[]>('/me/followed-doctors', 'follows');
  // Родственник открыл врача не из записи: спрашиваем, кого он записывает
  const people = useApi<any[]>(user?.role === 'RELATIVE' && !forWhom.patientId ? '/delegations' : null);
  const [branch, setBranch] = useState<string | null>(null);
  const [person, setPerson] = useState<{ patientId: string; patientName: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const d = doctor.data;
  if (!d) return <Screen title={t('doctor')}>{doctor.loading ? <Loading /> : <ErrorView error={doctor.error ?? '—'} onRetry={doctor.refetch} />}</Screen>;

  const branches: any[] = d.branches.map((b: any) => b.branch);
  const branchId = branch ?? branches[0]?.id;
  const follow = follows.data?.find((f) => f.doctorId === id);
  const canBookFor = people.data?.filter((p) => p.permissions.includes('book')) ?? [];
  const patient = forWhom.patientId ? forWhom : person ?? (canBookFor.length === 1 ? { patientId: canBookFor[0].patientId, patientName: canBookFor[0].patient.fullName } : null);
  const specialty = settings.lang === 'kk' ? d.specialty.nameKk || d.specialty.name : settings.lang === 'en' ? d.specialty.nameEn || d.specialty.name : d.specialty.name;

  // Подписка меняется только после ответа сервера, без офлайн-очереди
  const save = async (notifyOn: Kind[] | null) => {
    setErr(null);
    setBusy(true);
    try {
      if (notifyOn) await send('/me/followed-doctors', { doctorId: id, notifyOn });
      else await send(`/me/followed-doctors/${id}`, {}, 'DELETE');
      invalidate();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t('doctor')}>
      <Card>
        <Txt size={22} weight="800">{d.fullName}</Txt>
        <Txt size={18} weight="700" color={c.primary}>{specialty}</Txt>
        <Txt muted>{d.category} · {t('experience')} {d.experienceYears} {t('years')} · ★ {d.rating}</Txt>
        <Txt muted>{t('price')}: {d.price.toLocaleString('ru-RU')} ₸</Txt>
      </Card>

      <Btn title={follow ? t('unfollowDoctor') : t('followDoctor')} icon={follow ? 'notifications-off-outline' : 'notifications-outline'} variant={follow ? 'outline' : 'primary'} loading={busy} disabled={!follows.data} onPress={() => save(follow ? null : [...KINDS])} />
      {follow ? (
        <Card style={{ marginTop: 10 }}>
          <Txt weight="800">{t('notifyAbout')}</Txt>
          {KINDS.map((k) => {
            const label = t(k === 'hours' ? 'notifyHours' : 'notifySlots');
            return (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
                <Txt style={{ flex: 1 }}>{label}</Txt>
                <Switch accessibilityLabel={label} disabled={busy} value={follow.notifyOn.includes(k)} onValueChange={(v) => save(KINDS.filter((x) => (x === k ? v : follow.notifyOn.includes(x))))} trackColor={{ true: c.primary }} />
              </View>
            );
          })}
        </Card>
      ) : null}
      {err ? <ErrorView error={err} /> : null}

      <H2>{t('doctorSchedule')}</H2>
      {!rules.data ? (rules.loading ? <Loading /> : <ErrorView error={rules.error ?? '—'} onRetry={rules.refetch} />) : (
        <Card>
          {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
            const day = rules.data!.filter((r) => r.weekday === wd);
            return (
              <View key={wd} accessible style={{ paddingVertical: 8, borderTopWidth: wd === 1 ? 0 : 1, borderColor: c.border }}>
                <Txt weight="800" muted={!day.length}>{fmtWeekday(wd, settings.lang)}{day.length ? '' : ` — ${t('dayOff')}`}</Txt>
                {day.map((r) => (
                  <View key={r.id} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
                    <Txt weight="700" color={c.primary}>{fmtMinutes(r.startMinute)}–{fmtMinutes(r.endMinute)}</Txt>
                    <Txt muted>{r.branch.name}{r.room ? `, ${t('room')} ${r.room.number}` : ''}</Txt>
                  </View>
                ))}
              </View>
            );
          })}
        </Card>
      )}

      <H2>{patient?.patientName ? `${t('bookFor')}: ${patient.patientName}` : t('freeTime')}</H2>
      {canBookFor.length > 1 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {canBookFor.map((p) => <Chip key={p.patientId} label={p.patient.fullName} active={patient?.patientId === p.patientId} onPress={() => setPerson({ patientId: p.patientId, patientName: p.patient.fullName })} />)}
        </View>
      ) : null}
      {branches.map((b) => (
        <Fragment key={b.id}>
        <Card onPress={branches.length > 1 ? () => setBranch(b.id) : undefined} label={`${b.name}. ${b.address}`} style={b.id === branchId ? { borderColor: c.primary, borderWidth: 2 } : undefined}>
          <Txt weight="800">{b.id === branchId && branches.length > 1 ? '✓ ' : ''}{b.name}</Txt>
          <Txt muted>{b.clinic.name}</Txt>
          <Txt muted>{b.address}</Txt>
        </Card>
        {/* Не внутри карточки: VoiceOver не видит кнопку в нажимаемом блоке */}
        {b.id === branchId ? <Btn title={t('route')} icon="navigate-outline" variant="ghost" onPress={() => openRoute(b)} /> : null}
        </Fragment>
      ))}
      {user?.role === 'PATIENT' || patient ? (
        <SlotPicker key={branchId} doctorId={id} branchId={branchId} onPick={(start) => router.push({ pathname: '/book', params: { doctorId: id, branchId, start, ...patient } })} />
      ) : null}
    </Screen>
  );
}
