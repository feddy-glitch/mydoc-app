import { useSyncExternalStore } from 'react';
import { useApi, useApp } from '../lib/app';
import { Segmented, Txt } from './ui';

interface StaffClinic { id: string; name: string; city: string; branches: { id: string; name: string }[] }

// Выбранная клиника общая для всех экранов врача и живёт до перезапуска приложения
let chosen: string | undefined;
const subs = new Set<() => void>();
const choose = (id: string) => { chosen = id; subs.forEach((f) => f()); };

/** Клиника, в которой врач сейчас работает. Пока список не пришёл, id пуст и данные не запрашиваются */
export function useStaffClinic() {
  const picked = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => chosen);
  const q = useApi<StaffClinic[]>('/doctor/clinics', 'staff.clinics');
  const list = q.data ?? [];
  // Сохранённый выбор мог остаться от другого врача
  const clinic = list.find((x) => x.id === picked) ?? list[0];
  return { clinic, list, error: q.error, refetch: q.refetch };
}

export function StaffClinicPicker() {
  const { clinic, list } = useStaffClinic();
  if (!clinic) return null;
  if (list.length === 1) return <Txt muted style={{ marginBottom: 8 }}>{clinic.name}</Txt>;
  return <Segmented value={clinic.id} onChange={choose} options={list.map((x) => ({ value: x.id, label: x.name }))} />;
}

/** Фильтр «Мои клиники» у пациента. Показывается, когда клиник больше одной */
export function ClinicFilter({ clinics, value, onChange }: { clinics: { id: string; name: string }[]; value: string; onChange: (id: string) => void }) {
  const { t } = useApp();
  const list = [...new Map(clinics.map((x) => [x.id, x.name])).entries()];
  if (list.length < 2) return null;
  return <Segmented value={value} onChange={onChange} options={[{ value: '', label: t('allClinics') }, ...list.map(([id, label]) => ({ value: id, label }))]} />;
}
