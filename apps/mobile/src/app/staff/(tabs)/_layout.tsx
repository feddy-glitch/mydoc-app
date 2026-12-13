import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useApp } from '../../../lib/app';

const TABS = [
  ['index', 'Расписание', 'calendar-outline'],
  ['patients', 'Пациенты', 'people-outline'],
  ['protocols', 'Протоколы', 'book-outline'],
  ['hours', 'Мои часы', 'time-outline'],
] as const;

/** Режим врача. Интерфейс персонала на русском, как и Web-панель */
export default function StaffLayout() {
  const { ready, user, c, s } = useApp();
  if (!ready) return null;
  if (user?.role !== 'DOCTOR') return <Redirect href="/" />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.primary, tabBarInactiveTintColor: c.muted, tabBarLabelStyle: { fontSize: 12 * s, fontWeight: '700' }, tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border, minHeight: 64 }, lazy: true }}>
      {TABS.map(([name, title, icon]) => (
        <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color, size }) => <Ionicons name={icon} color={color as string} size={size} /> }} />
      ))}
    </Tabs>
  );
}
