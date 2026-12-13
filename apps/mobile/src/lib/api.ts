/**
 * HTTP-клиент мобильного приложения.
 * Все данные — только через API-сервер MyDoc (никаких прямых подключений к МИС).
 * - GET: при ошибке сети отдаём последний зашифрованный кэш с пометкой времени.
 * - Изменения: ключ идемпотентности; без сети — в очередь «Ожидает синхронизации».
 *   Успех показывается только после подтверждения сервером.
 */
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { prefs, secureCache, secureToken } from './secure';

function defaultUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  // В Expo Go берём IP компьютера, на котором запущен dev-сервер
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host && Platform.OS !== 'web') return `http://${host}:4000/api/v1`;
  return 'http://localhost:4000/api/v1';
}
export const API_URL = defaultUrl();

export class ApiError extends Error {
  constructor(public status: number, message: string, public offline = false) {
    super(message);
  }
}

let unauthorized: (() => void) | null = null;
let reach: ((ok: boolean) => void) | null = null;
/** Доступен ли сервер (интернет может быть, а сервер — нет) */
export const onReachability = (fn: (ok: boolean) => void) => (reach = fn);
export const onUnauthorized = (fn: () => void) => (unauthorized = fn);

async function raw<T>(path: string, method = 'GET', body?: unknown, idemKey?: string): Promise<T> {
  const token = await secureToken.get();
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Accept-Language': 'ru', 'X-Client': 'mobile' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idemKey) headers['Idempotency-Key'] = idemKey;
  let res: Response;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
  } catch {
    reach?.(false);
    throw new ApiError(0, 'Нет соединения с сервером', true);
  } finally {
    clearTimeout(timer);
  }
  reach?.(true);
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) {
    if (res.status === 401 && token) unauthorized?.();
    throw new ApiError(res.status, Array.isArray(json?.message) ? json.message.join(', ') : json?.message ?? `Ошибка ${res.status}`);
  }
  return json as T;
}

export interface Cached<T> {
  data: T;
  fromCache: boolean;
  at: number;
}

/** GET с откатом на кэш. cacheKey задаётся только для разрешённых к офлайн-хранению данных */
export async function get<T>(path: string, cacheKey?: string): Promise<Cached<T>> {
  try {
    const data = await raw<T>(path);
    if (cacheKey) secureCache.set(cacheKey, data).catch(() => undefined);
    return { data, fromCache: false, at: Date.now() };
  } catch (e) {
    if (cacheKey && (e as ApiError).offline) {
      const c = await secureCache.get<T>(cacheKey);
      if (c) return { data: c.data, fromCache: true, at: c.at };
    }
    throw e;
  }
}

export const send = <T = any>(path: string, body: unknown = {}, method = 'POST') => raw<T>(path, method, body, Crypto.randomUUID());
export const rawGet = <T = any>(path: string) => raw<T>(path);

// ---------------- Очередь ожидающих операций ----------------
export interface PendingOp {
  id: string; // = Idempotency-Key, повтор безопасен
  path: string;
  method: string;
  body: unknown;
  title: string; // понятное описание для пользователя
  createdAt: number;
  attempts: number;
  lastError?: string;
}

let listeners: ((q: PendingOp[]) => void)[] = [];
export const subscribeQueue = (fn: (q: PendingOp[]) => void) => {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
};
const loadQ = () => prefs.get<PendingOp[]>('queue', []);
const saveQ = async (q: PendingOp[]) => {
  await prefs.set('queue', q);
  listeners.forEach((l) => l(q));
};
export const getQueue = loadQ;

/**
 * Выполнить изменение. Если сети нет — операция ставится в очередь,
 * и вызывающий получает { queued: true } (НЕ успех).
 */
export async function mutate<T = any>(path: string, body: unknown, title: string, method = 'POST'): Promise<{ queued: false; data: T } | { queued: true }> {
  const id = Crypto.randomUUID();
  try {
    const data = await raw<T>(path, method, body, id);
    return { queued: false, data };
  } catch (e) {
    if ((e as ApiError).offline) {
      const q = await loadQ();
      await saveQ([...q, { id, path, method, body, title, createdAt: Date.now(), attempts: 0 }]);
      return { queued: true };
    }
    throw e;
  }
}

/** Отправка очереди после восстановления связи. Возвращает результаты для уведомления пользователя */
export async function flushQueue(): Promise<{ ok: PendingOp[]; failed: PendingOp[] }> {
  const q = await loadQ();
  const ok: PendingOp[] = [];
  const failed: PendingOp[] = [];
  const rest: PendingOp[] = [];
  for (const op of q) {
    try {
      await raw(op.path, op.method, op.body, op.id);
      ok.push(op);
    } catch (e) {
      const err = e as ApiError;
      if (err.offline) rest.push({ ...op, attempts: op.attempts + 1 });
      else failed.push({ ...op, lastError: err.message }); // сервер отказал (например, время заняли) — сообщаем
    }
  }
  await saveQ(rest);
  return { ok, failed };
}

export async function discardOp(id: string) {
  await saveQ((await loadQ()).filter((o) => o.id !== id));
}
