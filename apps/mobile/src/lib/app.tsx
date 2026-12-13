import NetInfo from '@react-native-community/netinfo';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, useColorScheme } from 'react-native';
import EventSource from 'react-native-sse';
import { dictionaries, type Lang, type TKey } from '../i18n';
import { API_URL, flushQueue, get, getQueue, onReachability, onUnauthorized, rawGet, send, subscribeQueue, type PendingOp } from './api';
import { prefs, secureCache, secureToken } from './secure';
import { dark, light, type Colors } from './theme';

export interface User {
  id: string;
  role: 'PATIENT' | 'RELATIVE' | 'DOCTOR' | 'REGISTRAR' | 'ADMIN';
  fullName: string;
  patientId?: string | null;
}

export interface Settings {
  lang: Lang;
  simple: boolean;
  theme: 'system' | 'light' | 'dark';
  textScale: 1 | 1.2 | 1.4;
}
const DEFAULT_SETTINGS: Settings = { lang: 'ru', simple: false, theme: 'system', textScale: 1 };

export interface MfaChallenge {
  challengeId: string;
  demoCode?: string;
}
type LoginResult = { accessToken?: string; user?: User } & Partial<MfaChallenge>;
const STAFF_IDLE_MS = 5 * 60000; // врач: выход, если приложение было свёрнуто дольше

interface AppCtx {
  ready: boolean;
  user: User | null;
  settings: Settings;
  setSettings: (p: Partial<Settings>) => void;
  t: (k: TKey) => string;
  c: Colors;
  isDark: boolean;
  /** Множитель размеров: текст, отступы, высота кнопок */
  s: number;
  /** Врачу сервер отвечает запросом второго фактора: вход завершает verifyMfa */
  login: (phone: string, password: string) => Promise<MfaChallenge | null>;
  verifyMfa: (challengeId: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  // Синхронизация
  net: 'online' | 'offline' | 'noserver';
  lastSync: Date | null;
  pending: PendingOp[];
  revision: number;
  invalidate: () => void;
  syncMessage: string | null;
  clearSyncMessage: () => void;
}

const Ctx = createContext<AppCtx>(null!);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [net, setNet] = useState<'online' | 'offline' | 'noserver'>('online');
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [pending, setPending] = useState<PendingOp[]>([]);
  const [revision, setRevision] = useState(0);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const seq = useRef(0);

  const invalidate = useCallback(() => setRevision((r) => r + 1), []);

  // Восстановление настроек и сессии
  useEffect(() => {
    (async () => {
      setSettingsState({ ...DEFAULT_SETTINGS, ...(await prefs.get<Partial<Settings>>('settings', {})) });
      setPending(await getQueue());
      if (await secureToken.get()) {
        try {
          const me = await get<User>('/auth/me', 'me');
          if (me.data.role === 'DOCTOR' && Date.now() - (await prefs.get<number>('hiddenAt', 0)) > STAFF_IDLE_MS) {
            await secureToken.clear();
            await secureCache.wipe();
          } else setUser(me.data);
        } catch {
          await secureToken.clear();
        }
      }
      setReady(true);
    })();
    return subscribeQueue(setPending);
  }, []);

  const setSettings = useCallback((p: Partial<Settings>) => {
    setSettingsState((s) => {
      const next = { ...s, ...p };
      prefs.set('settings', next);
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    await secureToken.clear();
    await secureCache.wipe(); // локальные медданные удаляются при выходе
    setUser(null);
  }, []);
  useEffect(() => onUnauthorized(() => logout()), [logout]);

  const enter = useCallback(async (r: LoginResult) => {
    if (!r.accessToken || !r.user) throw new Error('Сервер не вернул сессию');
    if (!['PATIENT', 'RELATIVE', 'DOCTOR'].includes(r.user.role)) throw new Error('Регистратура и администраторы работают в Web-панели.');
    await secureToken.set(r.accessToken);
    setUser(r.user);
  }, []);

  const login = useCallback(async (phone: string, password: string) => {
    const r = await send<LoginResult>('/auth/login', { phone, password });
    if (r.challengeId) return { challengeId: r.challengeId, demoCode: r.demoCode };
    await enter(r);
    return null;
  }, [enter]);
  const verifyMfa = useCallback(async (challengeId: string, code: string) => enter(await send<LoginResult>('/auth/mfa/verify', { challengeId, code })), [enter]);

  // Врач: короткая сессия. Надолго свернул приложение — данные пациентов стираются
  useEffect(() => {
    if (user?.role !== 'DOCTOR') return;
    prefs.set('hiddenAt', Date.now());
    const sub = AppState.addEventListener('change', async (st) => {
      if (st === 'background') prefs.set('hiddenAt', Date.now());
      if (st === 'active' && Date.now() - (await prefs.get<number>('hiddenAt', 0)) > STAFF_IDLE_MS) logout();
    });
    return () => sub.remove();
  }, [user, logout]);

  // Отправка очереди и обновление данных при восстановлении связи
  const onReconnect = useCallback(async () => {
    const { ok, failed } = await flushQueue();
    if (!ok.length && !failed.length && (await getQueue()).length) return; // связи всё ещё нет
    if (ok.length) setSyncMessage(`Отправлено после восстановления связи: ${ok.map((o) => o.title).join(', ')}`);
    if (failed.length) setSyncMessage(`Не удалось выполнить: ${failed.map((o) => `${o.title} — ${o.lastError}`).join('; ')}`);
    setLastSync(new Date());
    invalidate();
  }, [invalidate]);

  useEffect(() => {
    return NetInfo.addEventListener((s) => {
      const online = s.isConnected !== false && s.isInternetReachable !== false;
      setNet((prev) => {
        if (online && prev === 'offline') onReconnect();
        if (!online) return 'offline';
        return prev === 'offline' ? 'online' : prev;
      });
    });
  }, [onReconnect]);

  // Интернет есть, но сервер не отвечает — показываем это честно, а не «В сети»
  useEffect(() => {
    onReachability((ok) =>
      setNet((prev) => {
        if (prev === 'offline') return prev;
        if (ok && prev === 'noserver') setTimeout(() => onReconnect().catch(() => undefined), 0);
        return ok ? 'online' : 'noserver';
      }),
    );
  }, [onReconnect]);
  useEffect(() => {
    if (net !== 'noserver') return;
    const timer = setInterval(() => rawGet('/health').catch(() => undefined), 10000);
    return () => clearInterval(timer);
  }, [net]);

  // Автоматическая повторная попытка отправки, пока в очереди что-то есть
  useEffect(() => {
    if (!pending.length) return;
    const timer = setInterval(() => {
      onReconnect().catch(() => undefined);
    }, 10000);
    return () => clearInterval(timer);
  }, [pending.length, onReconnect]);

  // Оперативные обновления: SSE, пока приложение на экране (экономия батареи в фоне)
  useEffect(() => {
    if (!user) return;
    let es: EventSource | null = null;
    let poll: ReturnType<typeof setInterval>;
    const start = async () => {
      const token = await secureToken.get();
      es = new EventSource(`${API_URL}/sync/events?access_token=${token}`, { pollingInterval: 5000 });
      es.addEventListener('open', () => {
        setNet('online');
        setLastSync(new Date());
      });
      es.addEventListener('message' as any, () => undefined);
      (es as any).addEventListener('sync', (e: any) => {
        try {
          const ev = JSON.parse(e.data);
          seq.current = Math.max(seq.current, ev.seq);
          setLastSync(new Date());
          invalidate();
        } catch {}
      });
      // Резервная синхронизация: бесплатный туннель Cloudflare не пропускает SSE, без неё изменения не дошли бы
      // shortcut: опрос каждые 10 с, с постоянным HTTPS-адресом вернуть 60 с
      poll = setInterval(async () => {
        try {
          const r = await get<{ events: unknown[]; lastSeq: number }>(`/sync/changes?since=${seq.current}`);
          seq.current = r.data.lastSeq;
          setLastSync(new Date());
          if (r.data.events.length) invalidate();
        } catch {}
      }, 10000);
    };
    const stop = () => {
      es?.removeAllEventListeners();
      es?.close();
      clearInterval(poll);
    };
    start();
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        start();
        onReconnect();
      } else stop();
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [user, invalidate, onReconnect]);

  const isDark = settings.theme === 'dark' || (settings.theme === 'system' && scheme === 'dark');
  const value = useMemo<AppCtx>(
    () => ({
      ready, user, settings, setSettings,
      t: (k) => dictionaries[settings.lang][k] ?? dictionaries.ru[k],
      c: isDark ? dark : light,
      isDark,
      s: settings.textScale * (settings.simple ? 1.2 : 1),
      login, verifyMfa, logout, net, lastSync, pending, revision, invalidate,
      syncMessage, clearSyncMessage: () => setSyncMessage(null),
    }),
    [ready, user, settings, setSettings, isDark, login, verifyMfa, logout, net, lastSync, pending, revision, invalidate, syncMessage],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Загрузка данных: обновляется после событий синхронизации; при офлайне — из зашифрованного кэша */
export function useApi<T>(path: string | null, cacheKey?: string) {
  const { revision } = useApp();
  const [state, setState] = useState<{ data?: T; loading: boolean; error?: string; fromCache?: boolean; at?: number; key?: string }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    // Другой набор данных (клиника, пациент, день): старый не показываем, даже пока грузится новый
    setState((s) => (s.key === cacheKey ? { ...s, loading: true } : { loading: true, key: cacheKey }));
    get<T>(path, cacheKey)
      .then((r) => alive && setState({ data: r.data, loading: false, fromCache: r.fromCache, at: r.at, key: cacheKey }))
      .catch((e: Error) => alive && setState((s) => ({ ...s, loading: false, error: e.message })));
    return () => {
      alive = false;
    };
  }, [path, cacheKey, revision, tick]);
  const shown = state.key === cacheKey ? state : { loading: true };
  return { ...(shown as typeof state), refetch: () => setTick((x) => x + 1) };
}
