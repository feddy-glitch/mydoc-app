import { useState } from 'react';
import { send } from '../lib/api';
import { useApi, useApp } from '../lib/app';
import { fmtDay, fmtTime } from '../lib/format';
import { Badge, Btn, Card, Confirm, Txt } from './ui';

/** Предстоящие записи пациента из журнала MyDoc. Если MyDoc не подключён, ничего не показываем */
export function MyDocAppointments() {
  const { t, c, settings, user } = useApp();
  const status = useApi<{ canBook: boolean }>(user?.role === 'PATIENT' ? '/mydoc/status' : null);
  const q = useApi<any[]>(status.data?.canBook ? '/mydoc/appointments' : null);
  const [ask, setAsk] = useState<any>(null);
  const [error, setError] = useState('');
  if (!status.data?.canBook) return null;
  const cancel = async () => {
    const { id } = ask;
    setAsk(null);
    setError('');
    try {
      await send(`/mydoc/appointments/${id}`, undefined, 'DELETE');
      q.refetch();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  // Тестовый пациент общий для всех команд: показываем записи из нашего приложения, остальные только считаем
  const upcoming = (q.data ?? []).filter((a) => new Date(a.start).getTime() > Date.now());
  const list = upcoming.filter((a) => a.canCancel);
  return (
    <>
      <Confirm visible={!!ask} danger text={`${t('cancelAppointment')}: ${ask ? `${fmtDay(ask.start, settings.lang)}, ${fmtTime(ask.start, settings.lang)}` : ''}`} yes={t('cancelAppointment')} no={t('back')} onYes={cancel} onNo={() => setAsk(null)} />
      {q.error || error ? <Txt color={c.danger} style={{ marginBottom: 10 }}>{error || `${t('mydocSource')}: ${q.error}`}</Txt> : q.loading && !q.data ? <Txt muted style={{ marginBottom: 10 }}>{t('mydocLoading')}</Txt> : null}
      {list.map((a) => (
        <Card key={a.id}>
          <Badge label={t('mydocSource')} tone="info" icon="cloud-outline" />
          <Txt size={17} weight="800" color={c.primary} style={{ marginTop: 6 }}>{fmtDay(a.start, settings.lang)}, {fmtTime(a.start, settings.lang)}</Txt>
          <Txt weight="700">{a.service}</Txt>
          <Txt muted>{[a.doctor, a.branch, `№${a.id}`].filter(Boolean).join(' · ')}</Txt>
          <Btn title={t('cancelAppointment')} variant="ghost" onPress={() => setAsk(a)} />
        </Card>
      ))}
      {upcoming.length > list.length ? <Txt muted style={{ marginBottom: 10 }}>{t('mydocOthers')}: {upcoming.length - list.length}</Txt> : null}
    </>
  );
}
