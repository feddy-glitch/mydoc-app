// Время клиник Казахстана — UTC+5
const TZ = "Asia/Almaty";
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
export const fmtDateShort = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short", timeZone: TZ });
export const fmtDateTime = (iso: string) => `${fmtDate(iso)}, ${fmtTime(iso)}`;
export const fmtWeekday = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "short", timeZone: TZ });
export function age(birth: string) {
  const b = new Date(birth);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}
/** Сегодняшняя дата в KZ: 'YYYY-MM-DD' */
export const kzToday = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
export const kzDayStart = (d: string) => new Date(`${d}T00:00:00+05:00`);
export const addDays = (d: string, n: number) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + n)).toISOString().slice(0, 10);
export const minutesToHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const hhmmToMinutes = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };

export const APPT_STATUS: Record<string, { label: string; cls: string }> = {
  PENDING_CONFIRMATION: { label: "Ждёт подтверждения", cls: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200" },
  CONFIRMED: { label: "Подтверждён", cls: "bg-blue-100 text-blue-900 dark:bg-blue-900/40 dark:text-blue-200" },
  CHECKED_IN: { label: "Пришёл, в очереди", cls: "bg-violet-100 text-violet-900 dark:bg-violet-900/40 dark:text-violet-200" },
  IN_PROGRESS: { label: "Идёт приём", cls: "bg-orange-100 text-orange-900 dark:bg-orange-900/40 dark:text-orange-200" },
  COMPLETED: { label: "Завершён", cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200" },
  CANCELLED: { label: "Отменён", cls: "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200" },
  NO_SHOW: { label: "Не явился", cls: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200" },
};
export const SOURCE_LABEL: Record<string, string> = { mobile: "Мобильное приложение", web: "Web", registry: "Регистратура" };
export const LAB_STATUS: Record<string, string> = { ORDERED: "Назначен", IN_PROGRESS: "В работе", READY: "Готов" };
export const SYNC_STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "В очереди", cls: "bg-amber-100 text-amber-900" },
  SENT: { label: "Отправлено", cls: "bg-blue-100 text-blue-900" },
  CONFIRMED: { label: "Подтверждено", cls: "bg-emerald-100 text-emerald-900" },
  FAILED: { label: "Ошибка, повтор", cls: "bg-red-100 text-red-900" },
};
export const ROLE_LABEL: Record<string, string> = { PATIENT: "Пациент", RELATIVE: "Родственник", DOCTOR: "Врач", REGISTRAR: "Регистратура", ADMIN: "Администратор" };
