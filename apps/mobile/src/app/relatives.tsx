import { useState } from 'react';
import { Switch, View } from 'react-native';
import { Badge, Btn, Card, Confirm, Empty, ErrorView, Field, H2, Loading, Screen, Txt } from '../components/ui';
import { send } from '../lib/api';
import { useApi, useApp } from '../lib/app';

const PERMS = ['book', 'view_appointments', 'reminders', 'view_shared_documents'] as const;

export default function Relatives() {
  const { t, c, invalidate } = useApp();
  const q = useApi<any[]>('/delegations');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+7');
  const [perms, setPerms] = useState<string[]>(['view_appointments', 'reminders']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [created, setCreated] = useState<any>(null);
  const [revoke, setRevoke] = useState<any>(null);
  const label: Record<string, string> = { book: t('permBook'), view_appointments: t('permView'), reminders: t('permReminders'), view_shared_documents: t('permDocs') };

  const grant = async () => {
    setBusy(true);
    setErr(null);
    try {
      setCreated(await send('/delegations', { relativeName: name, relativePhone: phone, permissions: perms }));
      setName('');
      setPhone('+7');
      invalidate();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title={t('relatives')}>
      <Card style={{ backgroundColor: c.primarySoft }}><Txt weight="700">🔒 {t('noFullAccess')}</Txt></Card>
      {q.loading && !q.data ? <Loading /> : q.data?.length ? q.data.map((d) => (
        <Card key={d.id}>
          <Txt size={18} weight="800">{d.relativeName}</Txt>
          <Txt muted>{d.relativePhone}</Txt>
          <View style={{ marginVertical: 6 }}>
            <Badge label={d.status === 'active' ? t('statusActive') : d.status === 'pending' ? t('statusPending') : t('statusRevoked')} tone={d.status === 'active' ? 'success' : d.status === 'pending' ? 'warning' : 'neutral'} />
          </View>
          {d.permissions.map((p: string) => <Txt key={p}>✓ {label[p]}</Txt>)}
          {d.status === 'pending' ? <Txt weight="700" style={{ marginTop: 6 }}>{t('inviteCode')}: {d.inviteCode}</Txt> : null}
          {d.status !== 'revoked' ? <Btn title={t('revoke')} variant="danger" style={{ marginTop: 10 }} onPress={() => setRevoke(d)} /> : null}
        </Card>
      )) : <Empty text="—" icon="people-outline" />}

      <H2>{t('grantAccess')}</H2>
      <Field label={t('relativeName')} value={name} onChangeText={setName} />
      <Field label={t('relativePhone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Txt weight="700" style={{ marginBottom: 6 }}>{t('permissions')}</Txt>
      {PERMS.map((p) => (
        <Card key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Txt style={{ flex: 1 }}>{label[p]}</Txt>
          <Switch accessibilityLabel={label[p]} value={perms.includes(p)} onValueChange={(v) => setPerms(v ? [...perms, p] : perms.filter((x) => x !== p))} trackColor={{ true: c.primary }} />
        </Card>
      ))}
      {err ? <ErrorView error={err} /> : null}
      <Btn title={t('grantAccess')} onPress={grant} loading={busy} disabled={name.length < 2 || phone.length < 6 || !perms.length} />
      {created ? (
        <Card style={{ marginTop: 12, borderColor: c.success, borderWidth: 2 }}>
          <Txt>{t('inviteCode')}:</Txt>
          <Txt size={34} weight="800" color={c.success}>{created.inviteCode}</Txt>
          <Txt muted>{t('inviteHint')}</Txt>
        </Card>
      ) : null}
      <Confirm visible={!!revoke} text={t('revokeConfirm')} yes={t('revoke')} no={t('cancel')} danger onYes={async () => { await send(`/delegations/${revoke.id}/revoke`).catch(() => undefined); setRevoke(null); invalidate(); }} onNo={() => setRevoke(null)} />
    </Screen>
  );
}
