import { router } from 'expo-router';
import { Empty, Loading, Row, Screen } from '../components/ui';
import { send } from '../lib/api';
import { useApi, useApp } from '../lib/app';

export default function Notifications() {
  const { t, invalidate } = useApp();
  const q = useApi<any[]>('/me/notifications');
  return (
    <Screen title={t('notifications')}>
      {q.loading && !q.data ? <Loading /> : q.data?.length ? q.data.map((n) => (
        <Row
          key={n.id}
          icon={n.readAt ? 'mail-open-outline' : 'mail-unread-outline'}
          tone={n.readAt ? undefined : 'warning'}
          title={n.title}
          subtitle={`${n.body} · ${new Date(n.createdAt).toLocaleString('ru-RU')}`}
          onPress={async () => {
            await send(`/me/notifications/${n.id}/read`).catch(() => undefined);
            invalidate();
            if (n.link?.startsWith('/lab/')) router.push({ pathname: '/lab/[id]', params: { id: n.link.slice(5) } });
            else if (n.link?.startsWith('/appointment/')) router.push({ pathname: '/appointment/[id]', params: { id: n.link.slice(13) } });
            else if (n.link?.startsWith('/doctor/')) router.push({ pathname: '/doctor/[id]', params: { id: n.link.slice(8) } });
            else router.push('/(tabs)/records');
          }}
        />
      )) : <Empty text="—" icon="notifications-outline" />}
    </Screen>
  );
}
