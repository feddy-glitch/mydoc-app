import { router } from 'expo-router';
import { useState } from 'react';
import { Btn, Card, ErrorView, Field, Screen, Txt } from '../components/ui';
import { mutate } from '../lib/api';
import { useApp } from '../lib/app';

/** Загрузка внешнего документа (в прототипе — текстовая выписка; фото/PDF — после подключения хранилища файлов) */
export default function Upload() {
  const { t, c, invalidate } = useApp();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [queued, setQueued] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await mutate('/documents/external', { title, body, sizeKb: Math.ceil(body.length / 1024) + 1 }, title);
      invalidate();
      if (r.queued) setQueued(true);
      else router.back();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title={t('uploadDocument')}>
      <Txt muted style={{ marginBottom: 12 }}>Документ будет отмечен как «Загружен пациентом». Врач увидит его в вашей карте.</Txt>
      <Field label={t('title')} value={title} onChangeText={setTitle} placeholder="Например: Выписка из другой клиники" />
      <Field label={t('text')} value={body} onChangeText={setBody} multiline />
      {err ? <ErrorView error={err} /> : null}
      {queued ? <Card style={{ backgroundColor: c.warningSoft }}><Txt weight="700" color={c.warning}>{t('pendingSync')}</Txt></Card> : null}
      <Btn title={t('save')} onPress={submit} loading={busy} disabled={title.length < 2 || !body} />
    </Screen>
  );
}
