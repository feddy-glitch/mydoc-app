import { router } from 'expo-router';
import { useEffect, useState } from 'react';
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
  const list = useApi<any[]>(`/doctor/patients?q=${encodeURIComponent(q)}`, q ? undefined : 'staff.patients');
  return (
    <Screen title="Мои пациенты" back={false}>
      <Field label="Поиск по ФИО или ИИН" value={text} onChangeText={setText} autoCorrect={false} />
      <CacheNote at={list.fromCache ? list.at : undefined} />
      {!list.data ? (list.loading ? <Loading /> : <ErrorView error={list.error ?? '—'} onRetry={list.refetch} />) : list.data.length ? list.data.map((p) => (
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
