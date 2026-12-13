import type { Lang } from '../i18n';

const LOCALE: Record<Lang, string> = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-GB' };
// Время Казахстана — UTC+5. Сдвигаем сами: на телефонах со старой базой часовых поясов Asia/Almaty ещё UTC+6
const kz = (iso: string) => new Date(new Date(iso).getTime() + 5 * 3600e3);
const opt = (o: Intl.DateTimeFormatOptions) => ({ ...o, timeZone: 'UTC' });

export const fmtTime = (iso: string, l: Lang = 'ru') => kz(iso).toLocaleTimeString(LOCALE[l], opt({ hour: '2-digit', minute: '2-digit' }));
export const fmtDate = (iso: string, l: Lang = 'ru') => kz(iso).toLocaleDateString(LOCALE[l], opt({ day: 'numeric', month: 'long', year: 'numeric' }));
export const fmtDay = (iso: string, l: Lang = 'ru') => kz(iso).toLocaleDateString(LOCALE[l], opt({ weekday: 'long', day: 'numeric', month: 'long' }));
export const fmtShort = (iso: string, l: Lang = 'ru') => kz(iso).toLocaleDateString(LOCALE[l], opt({ weekday: 'short', day: 'numeric', month: 'short' }));

/** 0 = Вс … 6 = Сб, как в графике врача. 2023-01-01 — воскресенье */
export const fmtWeekday = (wd: number, l: Lang = 'ru') => new Date(`2023-01-0${wd + 1}T06:00:00Z`).toLocaleDateString(LOCALE[l], opt({ weekday: 'long' }));
export const fmtMinutes = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** 'YYYY-MM-DD' в местном времени Казахстана */
export const kzDate = (d = new Date()) => new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10);
export const dayIso = (d: string) => `${d}T06:00:00.000Z`; // полдень по KZ — для форматирования дня

export const age = (birth: string) => {
  const [b, n] = [new Date(birth), new Date()];
  return n.getFullYear() - b.getFullYear() - (n.getMonth() * 100 + n.getDate() < b.getMonth() * 100 + b.getDate() ? 1 : 0);
};

export const isUpcoming = (a: { start: string; end?: string; status: string }) => new Date(a.end ?? a.start).getTime() > Date.now() - 3600e3 && ['CONFIRMED', 'PENDING_CONFIRMATION', 'CHECKED_IN', 'IN_PROGRESS'].includes(a.status);

export const APPT_LABEL: Record<string, { ru: string; kk: string; en: string; tone: 'info' | 'warning' | 'success' | 'neutral' | 'danger'; icon: any }> = {
  PENDING_CONFIRMATION: { ru: 'Ждёт подтверждения', kk: 'Растауды күтуде', en: 'Pending', tone: 'warning', icon: 'time-outline' },
  CONFIRMED: { ru: 'Подтверждена', kk: 'Расталды', en: 'Confirmed', tone: 'success', icon: 'checkmark-circle-outline' },
  CHECKED_IN: { ru: 'Вы в очереди', kk: 'Кезектесіз', en: 'Checked in', tone: 'info', icon: 'people-outline' },
  IN_PROGRESS: { ru: 'Идёт приём', kk: 'Қабылдау жүріп жатыр', en: 'In progress', tone: 'warning', icon: 'medkit-outline' },
  COMPLETED: { ru: 'Состоялась', kk: 'Өтті', en: 'Completed', tone: 'neutral', icon: 'checkmark-done-outline' },
  CANCELLED: { ru: 'Отменена', kk: 'Тоқтатылды', en: 'Cancelled', tone: 'neutral', icon: 'close-circle-outline' },
  NO_SHOW: { ru: 'Неявка', kk: 'Келмеді', en: 'No-show', tone: 'danger', icon: 'alert-circle-outline' },
};
