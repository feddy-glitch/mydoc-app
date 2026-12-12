import { Redirect } from 'expo-router';
import { Loading } from '../components/ui';
import { useApp } from '../lib/app';

export default function Index() {
  const { ready, user } = useApp();
  if (!ready) return <Loading />;
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'RELATIVE') return <Redirect href="/relative" />;
  return <Redirect href="/(tabs)" />;
}
