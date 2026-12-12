/**
 * Казахстан с 2024 года живёт в едином часовом поясе UTC+5.
 * Все слоты и расписания считаются в местном времени клиники.
 */
export const TZ_OFFSET_MIN = 5 * 60;

/** 'YYYY-MM-DD' в местном времени */
export function localDate(d: Date): string {
  const local = new Date(d.getTime() + TZ_OFFSET_MIN * 60000);
  return local.toISOString().slice(0, 10);
}

/** Начало местного дня в UTC */
export function dayStartUtc(date: string): Date {
  const [y, m, dd] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd) - TZ_OFFSET_MIN * 60000);
}

export function atLocal(date: string, minutes: number): Date {
  return new Date(dayStartUtc(date).getTime() + minutes * 60000);
}

/** День недели в местном времени: 0 = Вс ... 6 = Сб */
export function localWeekday(date: string): number {
  const [y, m, dd] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
}

export function addDays(date: string, n: number): string {
  const [y, m, dd] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dd + n)).toISOString().slice(0, 10);
}

export function today(): string {
  return localDate(new Date());
}
