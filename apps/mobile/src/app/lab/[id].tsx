import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Badge, Card, ErrorView, Loading, Screen, Txt } from '../../components/ui';
import { explain, explainTerm } from '../../i18n/glossary';
import { useApi, useApp } from '../../lib/app';
import { fmtDate } from '../../lib/format';

export default function LabDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, c, settings } = useApp();
  const q = useApi<any>(`/labs/${id}`, `lab.${id}`);
  const l = q.data;
  if (!l) return <Screen title={t('results')}>{q.loading ? <Loading /> : <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />}</Screen>;
  const prev = (name: string) => l.previous?.values?.find((v: any) => v.name === name);
  const notes = l.conclusion ? explain(l.conclusion + ' ' + l.title, settings.lang) : [];
  return (
    <Screen title={l.title}>
      <Txt muted>{fmtDate(l.date, settings.lang)}</Txt>
      {l.status !== 'READY' ? (
        <Card style={{ marginTop: 12 }}><Badge label={l.status === 'IN_PROGRESS' ? t('inWork') : t('ordered')} tone="warning" icon="time-outline" /><Txt style={{ marginTop: 8 }}>Результат появится здесь автоматически, когда лаборатория его загрузит.</Txt></Card>
      ) : null}
      {l.values?.map((v: any) => {
        const p = prev(v.name);
        const tone = v.flag === 'high' || v.flag === 'low' ? 'danger' : 'success';
        const word = v.flag === 'high' ? t('high') : v.flag === 'low' ? t('low') : t('normal');
        const tip = explainTerm(v.name, settings.lang);
        return (
          <Card key={v.name} style={{ marginTop: 10 }} label={`${v.name}: ${v.value} ${v.unit}. ${word}. ${t('refRange')} ${v.refRange}`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <Txt size={18} weight="800" style={{ flex: 1 }}>{v.name}</Txt>
              <Badge label={word} tone={tone} icon={v.flag === 'high' ? 'arrow-up' : v.flag === 'low' ? 'arrow-down' : 'checkmark'} />
            </View>
            <Txt size={26} weight="800" color={tone === 'danger' ? c.danger : c.text}>{v.value} <Txt size={16} muted>{v.unit}</Txt></Txt>
            <Txt muted>{t('refRange')}: {v.refRange}</Txt>
            {p ? <Txt muted>{t('previous')} ({fmtDate(l.previous.date, settings.lang)}): {p.value} {p.unit} {Number(v.value) > Number(p.value) ? '↑' : Number(v.value) < Number(p.value) ? '↓' : '='}</Txt> : null}
            {tip ? <View style={{ backgroundColor: c.primarySoft, borderRadius: 10, padding: 10, marginTop: 8 }}><Txt size={15}>💬 {tip}</Txt></View> : null}
          </Card>
        );
      })}
      {l.conclusion ? (
        <>
          <Card style={{ marginTop: 12 }}>
            <Txt weight="800">{t('doctorConclusion')}</Txt>
            <Txt style={{ marginTop: 6 }}>{l.conclusion}</Txt>
          </Card>
          {notes.length ? (
            <Card style={{ backgroundColor: c.primarySoft }}>
              <Txt weight="800">{t('whatDoesItMean')}</Txt>
              {notes.map((n) => <Txt key={n.term} style={{ marginTop: 6 }}><Txt weight="700">{n.term}</Txt> — {n.text}</Txt>)}
            </Card>
          ) : null}
        </>
      ) : null}
      <Txt muted size={13} style={{ marginTop: 12 }}>{t('explanationNote')}</Txt>
    </Screen>
  );
}
