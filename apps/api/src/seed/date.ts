// Даты демо-данных в местном времени Казахстана (UTC+5), независимо от часового пояса сервера
const pad = (n: number) => String(n).padStart(2, '0');
const OFFSET = 5 * 3600e3;

/** «Местное» время, хранимое в Date как UTC-компоненты */
export function daysFromNow(days: number, hour = 9, minute = 0): Date {
  const local = new Date(Date.now() + OFFSET);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + days, hour, minute));
}
/**
 * Дата приёма только в рабочий день (Пн–Пт).
 * Будущие: n-й рабочий день от сегодня (в выходные отсчёт идёт от понедельника).
 * Прошедшие: календарные дни назад, выходной сдвигается на пятницу.
 */
export function workdaysFromNow(days: number, hour = 9, minute = 0): Date {
  const isWeekend = (x: Date) => x.getUTCDay() === 0 || x.getUTCDay() === 6;
  if (days < 0) {
    const d = daysFromNow(days, hour, minute);
    while (isWeekend(d)) d.setUTCDate(d.getUTCDate() - 1);
    return d;
  }
  const d = daysFromNow(0, hour, minute);
  while (isWeekend(d)) d.setUTCDate(d.getUTCDate() + 1);
  for (let left = days; left > 0; ) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (!isWeekend(d)) left--;
  }
  return d;
}
export const toISODate = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const toISODateTime = (d: Date) => `${toISODate(d)}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00`;
/** Строка местного времени → настоящий момент времени */
export const kz = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00+05:00` : `${s}+05:00`);
