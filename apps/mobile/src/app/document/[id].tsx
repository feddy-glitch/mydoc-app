import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { Badge, Btn, CacheNote, Card, ErrorView, Loading, Screen, Txt } from '../../components/ui';
import { send } from '../../lib/api';
import { useApi, useApp } from '../../lib/app';
import { fmtDate } from '../../lib/format';

export default function DocumentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, c, settings, user } = useApp();
  // Отложенная загрузка: тело документа (и большой файл) загружается только по кнопке
  const [open, setOpen] = useState(false);
  const q = useApi<any>(open ? `/documents/${id}` : null, `doc.${id}`);
  const [share, setShare] = useState<boolean | null>(null);
  const d = q.data;
  return (
    <Screen title={t('documents')}>
      {!open ? (
        <Card>
          <Txt>Документ загружается по запросу, чтобы экономить трафик и память телефона.</Txt>
          <Btn title={t('openDocument')} icon="document-text-outline" style={{ marginTop: 12 }} onPress={() => setOpen(true)} />
        </Card>
      ) : q.loading && !d ? (
        <><Txt muted>{t('loadingDocument')}</Txt><Loading /></>
      ) : !d ? (
        <ErrorView error={q.error ?? '—'} onRetry={q.refetch} />
      ) : (
        <>
          <CacheNote at={q.fromCache ? q.at : undefined} />
          <Txt size={22} weight="800">{d.title}</Txt>
          <Txt muted>{fmtDate(d.date, settings.lang)} · {d.issuedBy}</Txt>
          {d.signed ? <View style={{ marginTop: 6 }}><Badge label="Подписан врачом" tone="success" icon="shield-checkmark-outline" /></View> : null}
          {d.type === 'external' ? <View style={{ marginTop: 6 }}><Badge label="Загружен пациентом" tone="info" icon="person-outline" /></View> : null}
          <Card style={{ marginTop: 12 }}>
            <Txt size={17}>{d.body}</Txt>
          </Card>
          {user?.role === 'PATIENT' ? (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Txt style={{ flex: 1 }}>{t('shareWithRelatives')}</Txt>
              <Switch
                accessibilityLabel={t('shareWithRelatives')}
                value={share ?? d.shareWithRelatives}
                onValueChange={async (v) => {
                  setShare(v);
                  try {
                    await send(`/documents/${id}/share`, { share: v }, 'PATCH');
                  } catch {
                    setShare(!v);
                  }
                }}
                trackColor={{ true: c.primary }}
              />
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}
