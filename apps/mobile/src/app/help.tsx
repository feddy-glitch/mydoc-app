import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Chip, Field, H2, Screen, Txt } from '../components/ui';
import { rawGet } from '../lib/api';
import { useApp } from '../lib/app';
import { parse, SUGGESTIONS } from '../lib/assistant';
import { fmtDay, fmtTime, isUpcoming } from '../lib/format';
import { openRoute } from '../lib/maps';

const VOICE: Record<string, string> = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' };

export default function Help() {
  const { t, c, settings, user } = useApp();
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<{ text: string; action?: { label: string; go: () => void } } | null>(null);
  const L = settings.lang;

  const ask = async (q: string) => {
    setText(q);
    const intent = parse(q);
    try {
      if (intent.kind === 'book') {
        setAnswer({ text: 'Открываю запись. Выберите врача и удобное время.', action: { label: t('book'), go: () => router.push('/book/simple') } });
        router.push('/book/simple');
        return;
      }
      if (intent.kind === 'next') {
        const list = await rawGet('/appointments/mine');
        const next = list.filter(isUpcoming)[0];
        return setAnswer(
          next
            ? { text: `${fmtDay(next.start, L)}, ${fmtTime(next.start, L)}. ${next.doctor.specialty.name}, ${next.doctor.fullName}. ${next.branch.address}.`, action: { label: t('appointment'), go: () => router.push({ pathname: '/appointment/[id]', params: { id: next.id } }) } }
            : { text: t('noUpcoming'), action: { label: t('book'), go: () => router.push('/book/simple') } },
        );
      }
      if (intent.kind === 'results') {
        const ehr = await rawGet(`/patients/${user?.patientId}/ehr`);
        const ready = ehr.labs.filter((l: any) => l.status === 'READY').slice(0, 3);
        const txt = ready.map((l: any) => {
          const abn = (l.values ?? []).filter((v: any) => v.flag !== 'normal');
          return `${l.title}: ${abn.length ? `${t('high')}/${t('low')} — ${abn.map((v: any) => v.name).join(', ')}` : t('normal')}`;
        }).join('. ');
        return setAnswer({ text: txt || '—', action: { label: t('results'), go: () => router.push({ pathname: '/(tabs)/records', params: { tab: 'labs' } }) } });
      }
      if (intent.kind === 'clinic') {
        const p = await rawGet('/me/profile');
        const b = p.attachedClinic?.branches?.[0];
        return setAnswer(b ? { text: `${p.attachedClinic.name}, ${b.name}: ${b.address}. ${b.workHours}.`, action: { label: t('route'), go: () => openRoute(b) } } : { text: '—' });
      }
      if (intent.kind === 'documents') return setAnswer({ text: t('documents'), action: { label: t('documents'), go: () => router.push({ pathname: '/(tabs)/records', params: { tab: 'docs' } }) } });
      setAnswer({ text: 'Я пока не понял. Попробуйте одну из готовых фраз ниже или воспользуйтесь кнопками на главном экране.' });
    } catch (e) {
      setAnswer({ text: (e as Error).message });
    }
  };

  return (
    <Screen title={t('help')}>
      <H2>{t('assistant')}</H2>
      <Txt muted style={{ marginBottom: 8 }}>{t('assistantHint')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {SUGGESTIONS[L].map((s) => <Chip key={s} label={s} onPress={() => ask(s)} />)}
      </View>
      <Field label={t('ask')} value={text} onChangeText={setText} placeholder={t('assistantPlaceholder')} onSubmitEditing={() => ask(text)} returnKeyType="send" />
      <Btn title={t('ask')} icon="chatbubble-ellipses-outline" onPress={() => ask(text)} disabled={!text.trim()} />
      {answer ? (
        <Card style={{ marginTop: 12, backgroundColor: c.primarySoft }} >
          <Txt size={18}>{answer.text}</Txt>
          <View style={{ gap: 8, marginTop: 10 }}>
            <Btn title={t('listen')} icon="volume-high-outline" variant="outline" onPress={() => Speech.speak(answer.text, { language: VOICE[L], rate: 0.9 })} />
            {answer.action ? <Btn title={answer.action.label} onPress={answer.action.go} /> : null}
          </View>
        </Card>
      ) : null}
      <Txt muted size={13} style={{ marginTop: 8 }}>{t('voiceNote')}</Txt>

      <H2>{t('faq')}</H2>
      {[
        ['Как записаться к врачу?', 'На главном экране нажмите «Записаться к врачу», выберите врача и время, затем «Подтвердить запись».'],
        ['Как отменить запись?', '«Мои записи» → выберите запись → «Отменить запись». Приложение попросит подтвердить.'],
        ['Что делать, если нет интернета?', 'Сохранённые записи и результаты останутся доступны. Новая запись отправится автоматически, когда появится связь — до этого она помечена «Ожидает синхронизации».'],
        ['Может ли родственник помочь?', 'Да. Профиль → «Доступ для родственников». Вы сами выбираете, что ему можно, и в любой момент можете отозвать доступ.'],
        ['Как сделать текст крупнее?', 'Профиль → Настройки → «Простой режим» или «Размер текста».'],
      ].map(([q, a]) => (
        <Card key={q}><Txt weight="800">{q}</Txt><Txt style={{ marginTop: 4 }}>{a}</Txt></Card>
      ))}
    </Screen>
  );
}
