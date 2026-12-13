import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BookingResult } from '../../components/booking';
import { BigButton, Btn, Card, Confirm, Empty, Loading, Screen, Txt } from '../../components/ui';
import { mutate, rawGet } from '../../lib/api';
import { useApp } from '../../lib/app';
import { fmtDay, fmtTime } from '../../lib/format';

/**
 * Упрощённая запись для пожилых: 3 шага.
 * 1) К какому врачу  2) Ближайшее время в своей клинике  3) Подтверждение.
 */
export default function SimpleBook() {
  const { t, c, settings, invalidate, user } = useApp();
  const { patientId } = useLocalSearchParams<{ patientId?: string }>();
  const [specs, setSpecs] = useState<any[] | null>(null);
  const [spec, setSpec] = useState<any>(null);
  const [options, setOptions] = useState<any[] | null>(null);
  const [pick, setPick] = useState<any>(null);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<{ queued: boolean; appointmentId?: string } | null>(null);
  const [clinic, setClinic] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const profile = user?.role === 'PATIENT' ? await rawGet('/me/profile') : null;
      const clinics = await rawGet('/catalog/clinics');
      const cl = clinics.find((x: any) => x.id === profile?.attachedClinic?.id);
      if (!cl) return router.replace('/book'); // без прикрепления город и клинику выбирает сам пациент
      setClinic(cl);
      const all = await rawGet(`/catalog/specialties`);
      setSpecs(all.filter((s: any) => ['s1', 's2', 's3', 's5', 's7', 's8'].includes(s.id)));
    })().catch((e) => setErr(e.message));
  }, [user]);

  const chooseSpec = async (s: any) => {
    setSpec(s);
    setOptions(null);
    // Ищем ближайшее время у всех врачей этой специальности в клинике пациента
    const doctors = await rawGet(`/catalog/doctors?specialtyId=${s.id}&city=${encodeURIComponent(clinic.city)}`);
    const inClinic = doctors.filter((d: any) => d.branches.some((b: any) => b.branch.clinic.id === clinic.id));
    const found: any[] = [];
    for (const d of inClinic.length ? inClinic : doctors) {
      const br = d.branches.find((b: any) => b.branch.clinic.id === clinic.id) ?? d.branches[0];
      const days = await rawGet(`/catalog/doctors/${d.id}/days?branchId=${br.branchId}`);
      if (!days[0]) continue;
      const slots = await rawGet(`/catalog/doctors/${d.id}/slots?branchId=${br.branchId}&date=${days[0].date}`);
      slots.slice(0, 2).forEach((sl: any) => found.push({ ...sl, doctor: d, branch: br.branch }));
    }
    setOptions(found.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 4));
  };

  const submit = async () => {
    setAsk(false);
    setBusy(true);
    try {
      const r = await mutate<any>('/appointments', { doctorId: pick.doctorId, branchId: pick.branchId, start: pick.start, patientId }, `${spec.name}, ${fmtDay(pick.start, settings.lang)} ${fmtTime(pick.start, settings.lang)}`);
      setResult(r.queued ? { queued: true } : { queued: false, appointmentId: r.data.id });
      invalidate();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (result) return <Screen title={t('book')}><BookingResult result={result} onClose={() => router.replace('/(tabs)/appointments')} /></Screen>;

  return (
    <Screen title={t('book')}>
      {err ? <Txt color={c.danger} weight="700">{err}</Txt> : null}
      {!spec ? (
        <>
          <Txt size={22} weight="800" style={{ marginBottom: 12 }}>1. {t('chooseSpecialty')}</Txt>
          {specs ? specs.map((s) => <BigButton key={s.id} icon={s.icon} title={settings.lang === 'kk' ? s.nameKk || s.name : settings.lang === 'en' ? s.nameEn || s.name : s.name} onPress={() => chooseSpec(s)} />) : <Loading />}
          <Btn title={`${t('book')}: другие врачи и клиники`} variant="outline" onPress={() => router.replace('/book')} />
        </>
      ) : !pick ? (
        <>
          <Txt size={22} weight="800" style={{ marginBottom: 4 }}>2. {t('nearestTime')}</Txt>
          <Txt muted style={{ marginBottom: 12 }}>{clinic?.name}</Txt>
          {options === null ? <Loading /> : options.length ? options.map((o) => (
            <BigButton key={o.start + o.doctorId} icon="time-outline" title={`${fmtDay(o.start, settings.lang)}, ${fmtTime(o.start, settings.lang)}`} subtitle={`${o.doctor.fullName} · ${o.branch.address}`} onPress={() => setPick(o)} />
          )) : <Empty text={t('noSlots')} />}
          <Btn title={`← ${t('back')}`} variant="outline" onPress={() => setSpec(null)} />
        </>
      ) : (
        <>
          <Txt size={22} weight="800" style={{ marginBottom: 12 }}>3. {t('confirmBooking')}</Txt>
          <Card style={{ borderWidth: 2, borderColor: c.primary }}>
            <Txt size={24} weight="800">{fmtDay(pick.start, settings.lang)}</Txt>
            <Txt size={32} weight="800" color={c.primary}>{fmtTime(pick.start, settings.lang)}</Txt>
            <Txt size={20} weight="700">{spec.name}</Txt>
            <Txt size={18}>{pick.doctor.fullName}</Txt>
            <Txt size={18} muted>{pick.branch.address}</Txt>
          </Card>
          <Btn title={t('confirm')} icon="checkmark-circle-outline" onPress={() => setAsk(true)} loading={busy} />
          <Btn title={`← ${t('back')}`} variant="outline" onPress={() => setPick(null)} style={{ marginTop: 10 }} />
        </>
      )}
      <Confirm visible={ask} text={`${t('confirmBooking')}: ${pick ? `${fmtDay(pick.start, settings.lang)}, ${fmtTime(pick.start, settings.lang)}` : ''}?`} yes={t('confirm')} no={t('back')} onYes={submit} onNo={() => setAsk(false)} />
    </Screen>
  );
}
