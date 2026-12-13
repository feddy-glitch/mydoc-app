import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MyDocApi, recordStart, startTimes } from './mydoc-api.ts';

// Ответы — по примерам из документации MyDoc, к настоящему серверу тест не обращается
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

test('каталог MyDoc: токен, очередь, кэш и ошибки', async () => {
  process.env.MYDOC_API_TOKEN = 'test-token';
  const calls: { url: string; auth: string; at: number; method?: string; body?: any }[] = [];
  let next = () => reply(200, { IsSuccess: true, Error: null, Data: [{ id: 1, name: 'Филиал №1', short_name: 'Ф1' }] });
  const api = new MyDocApi();
  api.gapMs = 40;
  api.request = (async (url: string, init: RequestInit) => {
    calls.push({ url, auth: (init.headers as Record<string, string>).Authorization, at: Date.now(), method: init.method, body: init.body && JSON.parse(String(init.body)) });
    return next();
  }) as typeof fetch;

  const [a, b] = await Promise.all([api.branches(), api.branches()]);
  assert.equal(a[0].id, 1);
  assert.equal(a, b);
  assert.equal(calls.length, 1); // второй ответ — из кэша
  assert.equal(calls[0].auth, 'test-token'); // без Bearer, как требует документация

  await Promise.all([api.staff(1, 10), api.staff(1, 11)]);
  assert.ok(calls[2].at - calls[1].at >= 35); // не чаще разрешённого
  assert.ok(calls[1].url.endsWith('/bookingstaff?branch_id=1&service_ids=10'));

  next = () => reply(401, { IsSuccess: false, Error: 'x', Data: null });
  await assert.rejects(api.staff(2, 10), /не принял токен/);
  next = () => reply(200, { IsSuccess: false, Error: 'datetime должен быть в формате YYYY-MM-DD.', Data: null });
  await assert.rejects(api.day(1, 10, 5, 'завтра'), /YYYY-MM-DD/);
  next = () => reply(200, { IsSuccess: true, Error: null, Data: [] });
  assert.deepEqual(await api.staff(2, 10), []); // ошибка не осталась в кэше

  // Запись: источник и страна берутся из справочников, отказ MyDoc доходит до пользователя
  const answers = [[{ id: 5, name: 'Инстаграм' }, { id: 21, name: 'Мобильное приложение' }], [{ id: 1 }], { id: 26, day: '2026-12-14', time_from: '08:30', time_to: '08:50' }];
  next = () => reply(200, { IsSuccess: true, Error: null, Data: answers.shift() });
  const wish = { branch_id: 1, master_id: 222, service: 10, day: '2026-12-14', time_from: '08:30', cl_id: 7 };
  assert.equal((await api.book(wish)).id, 26);
  assert.equal(calls.at(-1)!.method, 'POST');
  assert.deepEqual(calls.at(-1)!.body, { branch_id: 1, master_id: 222, day: '2026-12-14', time_from: '08:30', cl_id: 7, service_ids: '10', source: 21, country_id: 1 });
  next = () => reply(200, { IsSuccess: false, Error: 'Выбранное время уже занято. Выберите другое.', Data: null });
  await assert.rejects(api.book(wish), /уже занято/);

  delete process.env.MYDOC_API_TOKEN;
  assert.throws(() => api.branches(), /нет токена/);
});

test('время записи MyDoc', () => {
  const day = { date: '2026-12-14', min_duration: 1200, slots: [{ from: 30600, to: 33600, from_time: '08:30', to_time: '09:20' }, { from: 50100, to: 50700, from_time: '13:55', to_time: '14:05' }], available_dates: [] };
  assert.deepEqual(startTimes(day, 0), ['08:30', '08:50']); // 09:10 и второе окно короче приёма
  assert.deepEqual(startTimes(day, Date.parse('2026-12-14T08:40:00+05:00')), ['08:50']);
  const start = '2026-12-14T03:30:00.000Z';
  const dayTs = Date.parse('2026-12-14T00:00:00+05:00') / 1000;
  assert.equal(recordStart({ day: dayTs, timefrom: 30600 }).toISOString(), start);
  assert.equal(recordStart({ day: dayTs, timefrom: dayTs + 30600 }).toISOString(), start);
});
