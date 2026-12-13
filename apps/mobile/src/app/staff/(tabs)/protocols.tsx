import { useEffect, useState } from 'react';
import { Card, Empty, ErrorView, Field, Loading, Screen, Txt } from '../../../components/ui';
import { useApi, useApp } from '../../../lib/app';

export default function StaffProtocols() {
  const { c } = useApp();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);
  const list = useApi<any[]>(`/catalog/protocols?q=${encodeURIComponent(q)}`, q ? undefined : 'staff.protocols');
  const part = (title: string, items: string[]) => (
    <>
      <Txt weight="800" style={{ marginTop: 10 }}>{title}</Txt>
      {items.map((x) => <Txt key={x}>• {x}</Txt>)}
    </>
  );
  return (
    <Screen title="Клинические протоколы" back={false}>
      <Field label="Название или код МКБ-10" value={text} onChangeText={setText} autoCorrect={false} />
      {!list.data ? (list.loading ? <Loading /> : <ErrorView error={list.error ?? '—'} onRetry={list.refetch} />) : list.data.length ? list.data.map((p) => (
        <Card key={p.id} onPress={() => setOpen(open === p.id ? null : p.id)} label={p.title}>
          <Txt size={18} weight="800">{p.title}</Txt>
          <Txt weight="700" color={c.primary}>{p.icd.join(', ')}</Txt>
          <Txt muted>{p.data.summary}</Txt>
          {open === p.id ? (
            <>
              {part('Диагностические критерии', p.data.criteria)}
              {part('Обследования', p.data.exams)}
              {part('Лечение', p.data.treatment.map((x: any) => `${x.drug} ${x.dosage} — ${x.schedule}, ${x.durationDays} дн.`))}
            </>
          ) : null}
        </Card>
      )) : <Empty text="Протоколов не нашли" icon="book-outline" />}
      <Txt muted size={13}>Содержимое протоколов упрощено для демонстрации и не является медицинской рекомендацией.</Txt>
    </Screen>
  );
}
