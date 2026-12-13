import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StaffClinicPicker, useStaffClinic } from '../../../components/clinic';
import { CacheNote, Empty, ErrorView, Field, Loading, Row, Screen } from '../../../components/ui';
import { useApi } from '../../../lib/app';
import { age } from '../../../lib/format';

export default function StaffPatients() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);
  const { clinic, ...cl } = useStaffClinic();
  // При поиске ключ другой клиники не совпадёт с текущим, поэтому списки не смешаются
  const list = useApi<any[]>(clinic ? `/doctor/patients?clinicId=${clinic.id}&q=${encodeURIComponent(q)}` : null, `staff.patients.${clinic?.id}${q ? `.${q}` : ''}`);
  return (
    <Screen title="Мои пациенты" back={false}>
      <StaffClinicPicker />
      <Field label="Поиск по ФИО или ИИН" value={text} onChangeText={setText} autoCorrect={false} />
      <CacheNote at={list.fromCache ? list.at : undefined} />
      {!list.data ? (cl.error && !clinic ? <ErrorView error={cl.error} onRetry={cl.refetch} /> : list.loading ? <Loading /> : <ErrorView error={list.error ?? '—'} onRetry={list.refetch} />) : list.data.length ? list.data.map((p) => (
        <Row
          key={p.id}
          icon="person-outline"
          tone={p.allergies.length ? 'danger' : undefined}
          title={p.fullName}
          subtitle={[`Возраст: ${age(p.birthDate)}`, ...(p.allergies.length ? [`аллергия: ${p.allergies.join(', ')}`] : []), ...p.chronic].join(' · ')}
          onPress={() => router.push({ pathname: '/staff/patient/[id]', params: { id: p.id } })}
        />
      )) : <Empty text={q ? 'Никого не нашли' : 'Пациентов пока нет'} icon="people-outline" />}
    </Screen>
  );
}
