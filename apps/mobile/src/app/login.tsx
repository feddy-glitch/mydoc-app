import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Btn, Card, Chip, ErrorView, Field, Screen, Txt } from '../components/ui';
import { LANG_NAMES, type Lang } from '../i18n';
import { rawGet } from '../lib/api';
import { useApp, type MfaChallenge } from '../lib/app';

export default function Login() {
  const { t, c, login, verifyMfa, user, ready, settings, setSettings } = useApp();
  const [phone, setPhone] = useState('+77011112233');
  const [password, setPassword] = useState('demo1234');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mfa, setMfa] = useState<MfaChallenge | null>(null);
  const [code, setCode] = useState('');
  const [demo, setDemo] = useState<{ phone: string; fullName: string; role: string }[]>([]);

  useEffect(() => {
    rawGet('/auth/demo-accounts').then((d) => setDemo(d.filter((x: any) => ['PATIENT', 'RELATIVE', 'DOCTOR'].includes(x.role)))).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (ready && user) router.replace('/');
  }, [ready, user]);

  const submit = async () => {
    setErr(null);
    setBusy(true);
    try {
      if (mfa) await verifyMfa(mfa.challengeId, code.trim());
      else setMfa(await login(phone, password));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (mfa) {
    return (
      <Screen title="Код подтверждения" back={false}>
        <Txt style={{ marginBottom: 12 }}>Второй шаг входа для врачей: введите код.</Txt>
        {mfa.demoCode ? (
          <Card style={{ backgroundColor: c.warningSoft }}>
            <Txt weight="800" color={c.warning}>Демо: ваш код {mfa.demoCode}</Txt>
            <Txt size={14}>В рабочей версии код приходит отдельно и на экране не показывается.</Txt>
          </Card>
        ) : null}
        <Field label="Код из 6 цифр" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} />
        {err ? <ErrorView error={err} /> : null}
        <Btn title={t('signIn')} onPress={submit} loading={busy} disabled={code.trim().length !== 6} />
        <Btn title={t('back')} variant="ghost" onPress={() => { setMfa(null); setCode(''); setErr(null); }} />
      </Screen>
    );
  }

  return (
    <Screen back={false}>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {(Object.keys(LANG_NAMES) as Lang[]).map((l) => (
          <Chip key={l} label={LANG_NAMES[l]} active={settings.lang === l} onPress={() => setSettings({ lang: l })} />
        ))}
      </View>
      <View style={{ alignItems: 'center', marginVertical: 16 }}>
        <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="medical" size={40} color={c.onPrimary} />
        </View>
        <Txt size={30} weight="800" style={{ marginTop: 8 }}>MyDoc</Txt>
        <Txt muted>{t('demoModeNote')}</Txt>
      </View>
      <Field label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      {err ? <ErrorView error={err} /> : null}
      <Btn title={t('signIn')} onPress={submit} loading={busy} />
      <Btn
        title={settings.simple ? `${t('simpleMode')}: ✓` : t('simpleMode')}
        variant="outline"
        icon="text-outline"
        onPress={() => setSettings({ simple: !settings.simple })}
        style={{ marginTop: 12 }}
      />
      {demo.length ? (
        <Card style={{ marginTop: 20 }}>
          <Txt weight="700" style={{ marginBottom: 8 }}>{t('demoAccounts')}</Txt>
          {demo.map((d) => (
            <Btn key={d.phone} variant="ghost" title={`${d.fullName} · ${d.phone}`} onPress={() => setPhone(d.phone)} style={{ justifyContent: 'flex-start' }} />
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
