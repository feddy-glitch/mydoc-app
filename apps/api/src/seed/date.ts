// Даты демо-данных в местном времени Казахстана (UTC+5), независимо от часового пояса сервера
const pad = (n: number) => String(n).padStart(2, '0');
const OFFSET = 5 * 3600e3;

/** «Местное» время, хранимое в Date как UTC-компоненты */
export function daysFromNow(days: number, hour = 9, minute = 0): Date {
  const local = new Date(Date.now() + OFFSET);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + days, hour, minute));
}
export const toISODate = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const toISODateTime = (d: Date) => `${toISODate(d)}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00`;
/** Строка местного времени → настоящий момент времени */
export const kz = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00+05:00` : `${s}+05:00`);
