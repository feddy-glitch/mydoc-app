/**
 * Защищённое хранение на устройстве.
 * - Токен доступа — только в SecureStore (Keychain / Android Keystore).
 * - Кэш медицинских данных шифруется AES-256-CTR ключом, который хранится в SecureStore,
 *   а зашифрованный блок — в AsyncStorage. При выходе ключ и кэш удаляются.
 * На Web (только для отладки) используется sessionStorage без кэширования медданных.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import aesjs from 'aes-js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN = 'mydoc_token';
const KEY = 'mydoc_cache_key';
const CACHE_PREFIX = 'mydoc.cache.';
const isWeb = Platform.OS === 'web';

export const secureToken = {
  async get() {
    if (isWeb) return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN) : null;
    return SecureStore.getItemAsync(TOKEN);
  },
  async set(v: string) {
    if (isWeb) return sessionStorage.setItem(TOKEN, v);
    await SecureStore.setItemAsync(TOKEN, v, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  },
  async clear() {
    if (isWeb) return sessionStorage.removeItem(TOKEN);
    await SecureStore.deleteItemAsync(TOKEN);
  },
};

let keyCache: Uint8Array | null = null;
async function getKey(): Promise<Uint8Array | null> {
  if (isWeb) return null;
  if (keyCache) return keyCache;
  let hex = await SecureStore.getItemAsync(KEY);
  if (!hex) {
    const bytes = Crypto.getRandomBytes(32);
    hex = aesjs.utils.hex.fromBytes(bytes);
    await SecureStore.setItemAsync(KEY, hex, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  }
  keyCache = aesjs.utils.hex.toBytes(hex);
  return keyCache;
}

const MAX_AGE_MS = 7 * 24 * 3600e3; // кэш живёт не дольше 7 дней

/** Зашифрованный кэш: { at, data } */
export const secureCache = {
  async set(key: string, data: unknown) {
    const k = await getKey();
    if (!k) return; // на Web медданные не кэшируем
    const iv = Crypto.getRandomBytes(16);
    const ctr = new aesjs.ModeOfOperation.ctr(k, new aesjs.Counter(iv));
    const bytes = ctr.encrypt(aesjs.utils.utf8.toBytes(JSON.stringify({ at: Date.now(), data })));
    await AsyncStorage.setItem(CACHE_PREFIX + key, aesjs.utils.hex.fromBytes(iv) + ':' + aesjs.utils.hex.fromBytes(bytes));
  },
  async get<T>(key: string): Promise<{ at: number; data: T } | null> {
    const k = await getKey();
    if (!k) return null;
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    try {
      const [ivHex, body] = raw.split(':');
      const ctr = new aesjs.ModeOfOperation.ctr(k, new aesjs.Counter(aesjs.utils.hex.toBytes(ivHex)));
      const parsed = JSON.parse(aesjs.utils.utf8.fromBytes(ctr.decrypt(aesjs.utils.hex.toBytes(body))));
      if (Date.now() - parsed.at > MAX_AGE_MS) {
        await AsyncStorage.removeItem(CACHE_PREFIX + key);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },
  /** Полная очистка при выходе из аккаунта */
  async wipe() {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(CACHE_PREFIX) || k.startsWith('mydoc.queue') || k.startsWith('mydoc.draft'));
    await AsyncStorage.multiRemove(keys);
    keyCache = null;
    if (!isWeb) await SecureStore.deleteItemAsync(KEY);
  },
};

/** Несекретные настройки и черновики */
export const prefs = {
  async get<T>(key: string, fallback: T): Promise<T> {
    const v = await AsyncStorage.getItem('mydoc.' + key);
    return v ? (JSON.parse(v) as T) : fallback;
  },
  set: (key: string, v: unknown) => AsyncStorage.setItem('mydoc.' + key, JSON.stringify(v)),
  remove: (key: string) => AsyncStorage.removeItem('mydoc.' + key),
};
