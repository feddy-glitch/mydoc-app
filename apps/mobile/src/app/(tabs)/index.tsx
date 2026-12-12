import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { AppointmentCard } from '../../components/appointment';
import { Badge, BigButton, Btn, CacheNote, Card, H2, Row, Screen, Txt } from '../../components/ui';
import { useApi, useApp } from '../../lib/app';
import { fmtDate, fmtDay, fmtTime, isUpcoming } from '../../lib/format';

export default function Home() {
  const { t, c, user, settings } = useApp();
  const appts = useApi<any[]>('/appointments/mine', 'appointments');
  const ehr = useApi<any>(user?.patientId ? `/patients/${user.patientId}/ehr` : null, 'ehr');
  const notif = useApi<any[]>('/me/notifications');
  const next = appts.data?.filter(isUpcoming)[0];
  const unread = notif.data?.filter((n) => !n.readAt).length ?? 0;
  const firstName = user?.fullName.split(' ')[0];

  if (settings.simple) {
    return (
      <Screen back={false}>
        <Txt size={26} weight="800">{t('hello')}, {firstName}!</Txt>
        {next ? (
          <Card onPress={() => router.push({ pathname: '/appointment/[id]', params: { id: next.id } })} style={{ marginTop: 12, borderColor: c.primary, borderWidth: 2 }}>
            <Txt size={16} muted>{t('nextAppointment')}</Txt>
            <Txt size={22} weight="800">{fmtDay(next.start, settings.lang)}, {fmtTime(next.start, settings.lang)}</Txt>
            <Txt size={18}>{next.doctor.specialty.name}</Txt>
          </Card>
        ) : (
          <Txt size={18} muted style={{ marginVertical: 12 }}>{t('noUpcoming')}</Txt>
        )}
        <View style={{ marginTop: 8 }}>
          <BigButton icon="add-circle-outline" title={t('book')} onPress={() => router.push('/book/simple')} />
          <BigButton icon="calendar-outline" title={t('myAppointments')} onPress={() => router.push('/(tabs)/appointments')} />
          <BigButton icon="flask-outline" title={t('results')} onPress={() => router.push({ pathname: '/(tabs)/records', params: { tab: 'labs' } })} />
          <BigButton icon="document-text-outline" title={t('documents')} onPress={() => router.push({ pathname: '/(tabs)/records', params: { tab: 'docs' } })} />
          <BigButton icon="call-outline" title={t('contactClinic')} onPress={() => router.push('/contact')} />
          <BigButton icon="help-buoy-outline" title={t('help')} onPress={() => router.push('/help')} />
        </View>
        <View style={{ gap: 10 }}>
          <Btn title={unread ? `${t('notifications')}: ${unread}` : t('notifications')} variant="outline" icon="notifications-outline" onPress={() => router.push('/notifications')} />
          <Btn title={t('tabProfile')} variant="outline" icon="person-outline" onPress={() => router.push('/(tabs)/profile')} />
          <Btn title={t('settings')} variant="outline" icon="settings-outline" onPress={() => router.push('/settings')} />
        </View>
      </Screen>
    );
  }

  const abnormalLabs = (ehr.data?.labs ?? []).filter((l: any) => l.status === 'READY' && l.values?.some((v: any) => v.flag !== 'normal')).slice(0, 2);
  const activeRx = (ehr.data?.prescriptions ?? []).filter((p: any) => p.status === 'active');
  const QUICK = [
    { icon: 'add-circle-outline', label: t('book'), go: () => router.push('/book') },
    { icon: 'flask-outline', label: t('results'), go: () => router.push({ pathname: '/(tabs)/records', params: { tab: 'labs' } }) },
    { icon: 'document-text-outline', label: t('documents'), go: () => router.push({ pathname: '/(tabs)/records', params: { tab: 'docs' } }) },
    { icon: 'medkit-outline', label: t('prescriptions'), go: () => router.push({ pathname: '/(tabs)/records', params: { tab: 'rx' } }) },
    { icon: 'call-outline', label: t('contactClinic'), go: () => router.push('/contact') },
    { icon: 'chatbubbles-outline', label: t('assistant'), go: () => router.push('/help') },
  ] as const;

  return (
    <Screen back={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt size={24} weight="800">{t('hello')}, {firstName}!</Txt>
        <Pressable onPress={() => router.push('/notifications')} accessibilityRole="button" accessibilityLabel={`${t('notifications')}: ${unread}`} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="notifications-outline" size={28} color={c.text} />
          {unread ? <View style={{ position: 'absolute', top: 6, right: 6, backgroundColor: c.danger, borderRadius: 9, minWidth: 18, alignItems: 'center' }}><Txt size={11} weight="800" color="#fff">{unread}</Txt></View> : null}
        </Pressable>
      </View>
      <CacheNote at={appts.fromCache ? appts.at : undefined} />
      <H2>{t('nextAppointment')}</H2>
      {next ? <AppointmentCard a={next} big /> : <Card><Txt muted>{t('noUpcoming')}</Txt><Btn title={t('book')} onPress={() => router.push('/book')} style={{ marginTop: 10 }} /></Card>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
        {QUICK.map((q) => (
          <Pressable key={q.label} onPress={q.go} accessibilityRole="button" accessibilityLabel={q.label} style={{ width: '31%', minHeight: 96, backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <Ionicons name={q.icon as any} size={28} color={c.primary} />
            <Txt size={13} weight="700" fit style={{ textAlign: 'center', marginTop: 4 }}>{q.label}</Txt>
          </Pressable>
        ))}
      </View>
      {abnormalLabs.length ? (
        <>
          <H2>{t('results')}</H2>
          {abnormalLabs.map((l: any) => (
            <Row key={l.id} icon="flask-outline" tone="danger" title={l.title} subtitle={`${fmtDate(l.date, settings.lang)} · ${l.values.filter((v: any) => v.flag !== 'normal').map((v: any) => `${v.name} ${v.flag === 'high' ? '↑' : '↓'}`).join(', ')}`} onPress={() => router.push({ pathname: '/lab/[id]', params: { id: l.id } })} />
          ))}
        </>
      ) : null}
      {activeRx.length ? (
        <>
          <H2>{t('prescriptions')}</H2>
          {activeRx.slice(0, 3).map((p: any) => (
            <Row key={p.id} icon="medkit-outline" tone="success" title={`${p.drug} ${p.dosage}`} subtitle={p.schedule} right={<Badge label={t('active')} tone="success" icon="checkmark" />} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}
