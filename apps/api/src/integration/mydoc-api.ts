import { BadGatewayException, ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { dayStartUtc } from '../common/time.ts';

export interface MyDocBranch { id: number; name: string; short_name: string }
export interface MyDocService { id: number; cat_id: number; name: string; minCost: number; maxCost: number; duration: number; first_date: string }
export interface MyDocStaff { id: number; fullname: string; position: string; rating: number | null; duration: number | null; cost: number | null }
export interface MyDocDay { date: string | null; min_duration: number | null; slots: { from: number; to: number; from_time: string; to_time: string }[]; available_dates: string[] }
export interface MyDocRecord { id: number; day: number; timefrom: number; master_id: number; branch_id: number; status: number; rec_status: number; details?: { service_id: number; detail_status: number }[] }
interface Reply<T> { IsSuccess: boolean; Error: string | null; Data: T; Pagination?: { HasMore?: boolean; NextCursor?: string | null } | null }

const MINUTE = 60_000;

/** Начало записи: API отдаёт метку времени, а в журнале изменений — секунды от начала дня. Принимаем оба вида */
export const recordStart = (r: { day: number; timefrom: number }) => new Date((r.timefrom < 86_400 ? r.day + r.timefrom : r.timefrom) * 1000);

/** Время, с которого приём целиком помещается в свободное окно. Прошедшее не предлагаем */
export function startTimes(day: MyDocDay, now = Date.now()): string[] {
  const step = day.min_duration || 1800;
  const base = day.date ? dayStartUtc(day.date).getTime() : 0;
  return day.slots.flatMap((s) => {
    const out: string[] = [];
    for (let t = s.from; t + step <= s.to; t += step) if (base + t * 1000 > now) out.push(new Date(t * 1000).toISOString().slice(11, 16));
    return out;
  });
}

/**
 * REST API MyDoc v1.1 (документация: https://api.my-doc.kz/): каталог, запись, отмена.
 * Запись меняется только у тестового пациента, которого выделили организаторы (см. mydoc-catalog.controller.ts).
 * Токен подписчика хранится на сервере (MYDOC_API_TOKEN) и в приложение не передаётся.
 */
@Injectable()
export class MyDocApi {
  private queue: Promise<unknown> = Promise.resolve();
  private cache = new Map<string, { until: number; data: Promise<any> }>();
  // Поля меняет только тест. 2,1 с — ограничение API: не чаще одного запроса в 2 секунды
  gapMs = 2100;
  request: typeof fetch = (...a) => fetch(...a);

  get enabled() {
    return !!process.env.MYDOC_API_TOKEN;
  }

  // shortcut: первые 50 филиалов (страница по умолчанию), постраничная загрузка — если у подписчика их больше
  branches = () => this.get<MyDocBranch[]>('branches', {}, 10 * MINUTE);
  services = async (branch_id: number) => (await this.get<{ services: MyDocService[] }>('bookingservices', { branch_id }, 5 * MINUTE)).services;
  staff = (branch_id: number, service: number) => this.get<MyDocStaff[]>('bookingstaff', { branch_id, service_ids: service }, 5 * MINUTE);
  day = (branch_id: number, service: number, staff_id: number, datetime?: string) =>
    this.get<MyDocDay>('bookingavailability', { branch_id, service_ids: service, staff_id, ...(datetime ? { datetime } : {}) }, MINUTE);
  // shortcut: имена из первых 100 услуг и сотрудников, у тестового подписчика их меньше
  serviceNames = () => this.get<{ id: number; name: string }[]>('services', { limit: 100 }, 60 * MINUTE);
  userNames = () => this.get<{ id: number; fullname: string }[]>('users', { limit: 100 }, 60 * MINUTE);

  /** Записи пациента за последние две недели изменений. Журнал у API постраничный */
  async journal(patient_id: number): Promise<MyDocRecord[]> {
    const last_update_time = `${new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10)} 00:00:00`;
    const out: MyDocRecord[] = [];
    let cursor = '';
    // shortcut: не больше 5 страниц, чтобы ответ уложился в таймаут приложения
    for (let i = 0; i < 5; i++) {
      const r = await this.enqueue<MyDocRecord[]>('GET', `journal?${new URLSearchParams({ patient_id: String(patient_id), last_update_time, ...(cursor ? { cursor } : {}) })}`);
      out.push(...r.Data);
      if (!r.Pagination?.HasMore || !r.Pagination.NextCursor) break;
      cursor = r.Pagination.NextCursor;
    }
    return out;
  }

  async book(b: { branch_id: number; master_id: number; service: number; day: string; time_from: string; cl_id: number }) {
    const sources = await this.get<{ id: number; name: string }[]>('patientsources', {}, 10 * MINUTE);
    const countries = await this.get<{ id: number }[]>('countries', { code: 'KZ' }, 10 * MINUTE);
    const source = sources.find((s) => /прилож|mobile|онлайн|интернет/i.test(s.name)) ?? sources[0];
    if (!source || !countries[0]) throw new BadGatewayException('MyDoc: нет источника пациента или страны');
    const { service, ...rest } = b;
    const r = await this.enqueue<{ id: number; day: string; time_from: string; time_to: string }>('POST', 'appointments', { ...rest, service_ids: String(service), source: source.id, country_id: countries[0].id });
    this.forgetSlots();
    return r.Data;
  }

  async cancel(id: number) {
    const r = await this.enqueue<{ id: number; status: number }>('DELETE', `appointments/${id}`);
    this.forgetSlots();
    return r.Data;
  }

  private forgetSlots() {
    for (const k of this.cache.keys()) if (k.startsWith('booking')) this.cache.delete(k);
  }

  private get<T>(path: string, params: Record<string, string | number>, ttl: number): Promise<T> {
    if (!this.enabled) throw new ServiceUnavailableException('MyDoc не подключён: нет токена');
    const key = `${path}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`;
    const hit = this.cache.get(key);
    if (hit && hit.until > Date.now()) return hit.data;
    for (const [k, v] of this.cache) if (v.until <= Date.now()) this.cache.delete(k);
    const data = this.enqueue<T>('GET', key).then((r) => r.Data);
    this.cache.set(key, { until: Date.now() + ttl, data });
    data.catch(() => this.cache.delete(key));
    return data;
  }

  /** Запросы идут по одному; сбой одного не останавливает следующие */
  private enqueue<T>(method: string, path: string, json?: object): Promise<Reply<T>> {
    if (!this.enabled) throw new ServiceUnavailableException('MyDoc не подключён: нет токена');
    const r = this.queue.then(() => this.load<T>(method, path, json));
    this.queue = r.catch(() => undefined).then(() => new Promise((ok) => setTimeout(ok, this.gapMs)));
    return r;
  }

  private async load<T>(method: string, path: string, json?: object): Promise<Reply<T>> {
    let body: Reply<T> | undefined;
    let status = 0;
    try {
      const r = await this.request(`${process.env.MYDOC_API_URL || 'https://api.my-doc.kz/api'}/${path}`, {
        method,
        headers: { Authorization: process.env.MYDOC_API_TOKEN!, Accept: 'application/json', ...(json ? { 'Content-Type': 'application/json' } : {}) },
        ...(json ? { body: JSON.stringify(json) } : {}),
        signal: AbortSignal.timeout(10_000),
      });
      status = r.status;
      body = await r.json();
    } catch {
      // ниже: нет ответа или ответ не JSON
    }
    if (status === 401) throw new BadGatewayException('MyDoc не принял токен');
    if (status === 403) throw new BadGatewayException('У токена MyDoc нет доступных филиалов');
    if (!body) throw new BadGatewayException(method === 'GET' ? 'MyDoc не отвечает' : 'MyDoc не ответил. Проверьте «Мои записи», прежде чем повторять');
    if (!body.IsSuccess || body.Data == null) {
      const text = `MyDoc: ${body.Error ?? 'нет данных'}`;
      throw method === 'GET' ? new BadGatewayException(text) : new ConflictException(text);
    }
    return body;
  }
}
