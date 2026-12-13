import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface MyDocBranch { id: number; name: string; short_name: string }
export interface MyDocService { id: number; cat_id: number; name: string; minCost: number; maxCost: number; duration: number; first_date: string }
export interface MyDocStaff { id: number; fullname: string; position: string; rating: number | null; duration: number | null; cost: number | null }
export interface MyDocDay { date: string | null; slots: { from_time: string; to_time: string }[]; available_dates: string[] }

const MINUTE = 60_000;

/**
 * Чтение каталога из REST API MyDoc v1.1 (документация: https://api.my-doc.kz/).
 * Только GET: записи в MyDoc отсюда не создаются и не меняются.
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

  private get<T>(path: string, params: Record<string, string | number>, ttl: number): Promise<T> {
    if (!this.enabled) throw new ServiceUnavailableException('MyDoc не подключён: нет токена');
    const key = `${path}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`;
    const hit = this.cache.get(key);
    if (hit && hit.until > Date.now()) return hit.data;
    for (const [k, v] of this.cache) if (v.until <= Date.now()) this.cache.delete(k);
    // Запросы идут по одному; сбой одного не останавливает следующие
    const data = this.queue.then(() => this.load<T>(key));
    this.queue = data.catch(() => undefined).then(() => new Promise((r) => setTimeout(r, this.gapMs)));
    this.cache.set(key, { until: Date.now() + ttl, data });
    data.catch(() => this.cache.delete(key));
    return data;
  }

  private async load<T>(key: string): Promise<T> {
    let body: { IsSuccess: boolean; Error: string | null; Data: T } | undefined;
    let status = 0;
    try {
      const r = await this.request(`${process.env.MYDOC_API_URL || 'https://api.my-doc.kz/api'}/${key}`, {
        headers: { Authorization: process.env.MYDOC_API_TOKEN!, Accept: 'application/json' },
        signal: AbortSignal.timeout(10_000),
      });
      status = r.status;
      body = await r.json();
    } catch {
      // ниже: нет ответа или ответ не JSON
    }
    if (status === 401) throw new BadGatewayException('MyDoc не принял токен');
    if (status === 403) throw new BadGatewayException('У токена MyDoc нет доступных филиалов');
    if (!body) throw new BadGatewayException('MyDoc не отвечает');
    if (!body.IsSuccess || body.Data == null) throw new BadGatewayException(`MyDoc: ${body.Error ?? 'нет данных'}`);
    return body.Data;
  }
}
