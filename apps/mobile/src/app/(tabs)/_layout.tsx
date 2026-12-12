import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useApp } from '../../lib/app';

export default function TabsLayout() {
  const { ready, user, t, c, s, settings } = useApp();
  if (!ready) return null;
  if (!user) return <Redirect href="/login" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.muted,
        tabBarLabelStyle: { fontSize: 13 * s, fontWeight: '700' },
        // Простой режим: без нижнего меню — только крупные кнопки на главной и «Назад»
        tabBarStyle: settings.simple ? { display: 'none' } : { backgroundColor: c.card, borderTopColor: c.border, minHeight: 64 },
        lazy: true,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabHome'), tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="appointments" options={{ title: t('tabAppointments'), tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="records" options={{ title: t('tabRecords'), tabBarIcon: ({ color, size }) => <Ionicons name="folder-open-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tabProfile'), tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" color={color as string} size={size} /> }} />
    </Tabs>
  );
}
