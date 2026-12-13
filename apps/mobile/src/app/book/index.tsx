import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { View } from 'react-native';
import { BookingResult, SlotPicker } from '../../components/booking';
import { Btn, Card, Chip, Confirm, Field, Loading, Row, Screen, Txt } from '../../components/ui';
import { mutate, rawGet } from '../../lib/api';
import { useApi, useApp } from '../../lib/app';
import { fmtDay, fmtTime } from '../../lib/format';
import { prefs } from '../../lib/secure';

interface Draft {
  city?: string;
  clinicId?: string;
  branchId?: string;
  specialtyId?: string;
  doctorId?: string;
  start?: string;
  reason?: string;
}
const STEPS = ['city', 'clinic', 'branch', 'specialty', 'doctor', 'time', 'confirm'] as const;

export default function Book() {
  const { t, settings, c, invalidate } = useApp();
  const { patientId, patientName, ...preset } = useLocalSearchParams<{ patientId?: string; patientName?: string; doctorId?: string; branchId?: string; start?: string }>();
  const fromDoctor = !!(preset.doctorId && preset.branchId && preset.start); // время выбрано на экране врача, осталось подтвердить
  const draftKey = `draft.booking.${patientId ?? 'me'}`;
  const [d, setD] = useState<Draft>(fromDoctor ? preset : {});
  const [step, setStep] = useState(fromDoctor ? STEPS.length - 1 : 0);
  const [restored, setRestored] = useState(false);
  const [data, setData] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ask, setAsk] = useState(false);
  const [result, setResult] = useState<{ queued: boolean; appointmentId?: string } | null>(null);

  // Восстановление черновика записи
  useEffect(() => {
    if (fromDoctor) return;
    prefs.get<{ d: Draft; step: number } | null>(draftKey, null).then((saved) => {
      if (saved && saved.step > 0) {
        setD(saved.d);
        setStep(saved.step);
        setRestored(true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (patch: Partial<Draft>, nextStep: number) => {
    const nd = { ...d, ...patch };
    setD(nd);
    setStep(nextStep);
    if (!fromDoctor) prefs.set(draftKey, { d: nd, step: nextStep });
  };

  // Загрузка данных для текущего шага
  useEffect(() => {
    const s = STEPS[step];
    const load = async () => {
      if (s === 'city') return { cities: await rawGet('/catalog/cities') };
      if (s === 'clinic') {
        const [clinics, facilities] = await Promise.all([rawGet(`/catalog/clinics?city=${encodeURIComponent(d.city!)}`), rawGet(`/catalog/facilities?city=${encodeURIComponent(d.city!)}`)]);
        return { clinics, facilities };
      }
      if (s === 'branch') return { clinics: await rawGet(`/catalog/clinics?city=${encodeURIComponent(d.city!)}`) };
      if (s === 'specialty') return { specialties: await rawGet(`/catalog/specialties?branchId=${d.branchId}`) };
      if (s === 'doctor') return { doctors: await rawGet(`/catalog/doctors?branchId=${d.branchId}&specialtyId=${d.specialtyId}`) };
      if (s === 'confirm' || s === 'time') return { doctor: await rawGet(`/catalog/doctors/${d.doctorId}`), branch: await rawGet(`/catalog/branches/${d.branchId}`) };
      return {};
    };
    setData({ loading: true });
    load().then(setData).catch((e) => setData({ error: e.message }));
  }, [step, d.city, d.branchId, d.specialtyId, d.doctorId]);

  const back = () => (step > 0 && !fromDoctor ? go({}, step - 1) : router.back());

  const submit = async () => {
    setAsk(false);
    setBusy(true);
    setErr(null);
    try {
      const title = `${data.doctor?.specialty?.name ?? ''}, ${fmtDay(d.start!, settings.lang)} ${fmtTime(d.start!, settings.lang)}`;
      const r = await mutate<any>('/appointments', { doctorId: d.doctorId, branchId: d.branchId, start: d.start, reason: d.reason, patientId }, title);
      if (!fromDoctor) await prefs.remove(draftKey);
      setResult(r.queued ? { queued: true } : { queued: false, appointmentId: r.data.id });
      invalidate();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const mydoc = useApi<{ enabled: boolean }>('/mydoc/status');
  const titles = [t('chooseCity'), t('chooseClinic'), t('chooseBranch'), t('chooseSpecialty'), t('chooseDoctor'), t('chooseTime'), t('confirmBooking')];
  const s = STEPS[step];

  if (result) return <Screen title={t('book')}><BookingResult result={result} onClose={() => router.replace('/(tabs)/appointments')} /></Screen>;

  return (
    <Screen title={patientName ? `${t('bookFor')}: ${patientName}` : t('book')} back={false}>
      {fromDoctor ? null : <Txt muted size={14}>{`Шаг ${step + 1} из ${STEPS.length}`}</Txt>}
      <Txt size={22} weight="800" style={{ marginBottom: 12 }}>{titles[step]}</Txt>
      {restored ? <Card style={{ backgroundColor: c.primarySoft }}><Txt size={14}>{t('draftRestored')}</Txt></Card> : null}

      {data.loading ? <Loading /> : data.error ? <Txt color={c.danger}>{data.error}</Txt> : (
        <>
          {s === 'city' && mydoc.data?.enabled ? <Row icon="cloud-outline" title={t('mydocCatalog')} subtitle={t('mydocSource')} onPress={() => router.push('/mydoc')} /> : null}
          {s === 'city' && data.cities?.map((x: string) => <Row key={x} icon="location-outline" title={x} onPress={() => go({ city: x }, 1)} />)}
          {s === 'clinic' && data.clinics?.map((x: any) => <Row key={x.id} icon="business-outline" title={x.name} subtitle={`★ ${x.description}`} onPress={() => go({ clinicId: x.id }, 2)} />)}
          {s === 'clinic' && data.facilities?.length ? <Row icon="call-outline" title={t('facilities')} subtitle={t('noOnlineBooking')} onPress={() => router.push({ pathname: '/facilities', params: { city: d.city! } })} /> : null}
          {s === 'branch' && data.clinics?.find((x: any) => x.id === d.clinicId)?.branches.map((b: any) => (
            <Row key={b.id} icon="navigate-outline" title={b.name} subtitle={`${b.address} · ${b.workHours}`} onPress={() => go({ branchId: b.id }, 3)} />
          ))}
          {s === 'specialty' && data.specialties?.map((x: any) => <Row key={x.id} icon={x.icon} title={settings.lang === 'kk' ? x.nameKk || x.name : settings.lang === 'en' ? x.nameEn || x.name : x.name} onPress={() => go({ specialtyId: x.id }, 4)} />)}
          {s === 'doctor' && data.doctors?.map((x: any) => (
            <Fragment key={x.id}>
            <Row icon="person-outline" title={x.fullName} subtitle={`${x.category} · ${t('experience')} ${x.experienceYears} ${t('years')} · ★ ${x.rating} · ${x.price.toLocaleString('ru-RU')} ₸`} onPress={() => go({ doctorId: x.id }, 5)} />
            <Btn title={t('scheduleAndBook')} icon="calendar-outline" variant="ghost" onPress={() => router.push({ pathname: '/doctor/[id]', params: { id: x.id, ...(patientId ? { patientId, patientName } : {}) } })} style={{ marginBottom: 12 }} />
            </Fragment>
          ))}
          {s === 'time' && (
            <>
              <Txt weight="700">{data.doctor?.fullName}</Txt>
              <Txt muted style={{ marginBottom: 8 }}>{data.branch?.name}, {data.branch?.address}</Txt>
              <SlotPicker doctorId={d.doctorId!} branchId={d.branchId!} value={d.start} onPick={(start) => go({ start }, 6)} />
            </>
          )}
          {s === 'confirm' && (
            <>
              <Card style={{ borderWidth: 2, borderColor: c.primary }}>
                <Txt size={22} weight="800">{fmtDay(d.start!, settings.lang)}</Txt>
                <Txt size={28} weight="800" color={c.primary}>{fmtTime(d.start!, settings.lang)}</Txt>
                <Txt size={18} weight="700" style={{ marginTop: 8 }}>{data.doctor?.specialty?.name}</Txt>
                <Txt>{data.doctor?.fullName}</Txt>
                <Txt muted>{data.branch?.clinic?.name} · {data.branch?.name}</Txt>
                <Txt muted>{data.branch?.address}</Txt>
                <Txt muted>{t('price')}: {data.doctor?.price?.toLocaleString('ru-RU')} ₸</Txt>
              </Card>
              {err ? <Txt color={c.danger} weight="700" style={{ marginBottom: 8 }}>{err}</Txt> : null}
              <Btn title={t('confirm')} icon="checkmark-circle-outline" onPress={() => setAsk(true)} loading={busy} style={{ marginBottom: 12 }} />
              <Field label={t('reason')} value={d.reason ?? ''} onChangeText={(reason) => go({ reason }, 6)} multiline />
            </>
          )}
        </>
      )}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
        <Btn title={`← ${t('back')}`} variant="outline" onPress={back} style={{ flex: 1 }} />
      </View>
      {settings.simple || fromDoctor ? null : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          {STEPS.slice(0, step).map((st, i) => <Chip key={st} label={`${i + 1}. ${titles[i]}`} onPress={() => go({}, i)} />)}
        </View>
      )}
      <Confirm visible={ask} text={`${t('confirmBooking')}?`} yes={t('confirm')} no={t('back')} onYes={submit} onNo={() => setAsk(false)} />
    </Screen>
  );
}
