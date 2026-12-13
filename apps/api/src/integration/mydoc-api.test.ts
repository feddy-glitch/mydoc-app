import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MyDocApi } from './mydoc-api.ts';

// Ответы — по примерам из документации MyDoc, к настоящему серверу тест не обращается
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

test('каталог MyDoc: токен, очередь, кэш и ошибки', async () => {
  process.env.MYDOC_API_TOKEN = 'test-token';
  const calls: { url: string; auth: string; at: number }[] = [];
  let next = () => reply(200, { IsSuccess: true, Error: null, Data: [{ id: 1, name: 'Филиал №1', short_name: 'Ф1' }] });
  const api = new MyDocApi();
  api.gapMs = 40;
  api.request = (async (url: string, init: RequestInit) => {
    calls.push({ url, auth: (init.headers as Record<string, string>).Authorization, at: Date.now() });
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

  delete process.env.MYDOC_API_TOKEN;
  assert.throws(() => api.branches(), /нет токена/);
});
