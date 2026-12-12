import { router } from 'expo-router';
import { View } from 'react-native';
import { useApp } from '../lib/app';
import { APPT_LABEL, fmtDay, fmtTime } from '../lib/format';
import { Badge, Card, Txt } from './ui';

export function AppointmentCard({ a, big }: { a: any; big?: boolean }) {
  const { settings, c } = useApp();
  const st = APPT_LABEL[a.status];
  const label = `${fmtDay(a.start, settings.lang)}, ${fmtTime(a.start, settings.lang)}. ${a.doctor.specialty.name}, ${a.doctor.fullName}. ${a.branch.address}`;
  return (
    <Card onPress={() => router.push({ pathname: '/appointment/[id]', params: { id: a.id } })} label={label} style={big ? { borderColor: c.primary, borderWidth: 2 } : undefined}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Txt size={big ? 20 : 17} weight="800" color={c.primary}>{fmtDay(a.start, settings.lang)}</Txt>
          <Txt size={big ? 28 : 20} weight="800">{fmtTime(a.start, settings.lang)}</Txt>
        </View>
        <Badge label={st[settings.lang]} tone={st.tone} icon={st.icon} />
      </View>
      <Txt size={17} weight="700" style={{ marginTop: 6 }}>{a.doctor.specialty.name}</Txt>
      <Txt muted>{a.doctor.fullName}</Txt>
      <Txt muted>{a.branch.clinic?.name} · {a.branch.name}, {a.branch.address}</Txt>
    </Card>
  );
}
