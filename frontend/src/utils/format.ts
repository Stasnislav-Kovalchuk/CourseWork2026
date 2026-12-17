import type { AppointmentStatus } from '../api/types';

const pad = (n: number) => String(n).padStart(2, '0');

export function parseLocal(value: string): Date {
  const [d, t = '00:00'] = value.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  return new Date(y, m - 1, day, hh, mm);
}

export const toDateString = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toLocalString = (d: Date) => `${toDateString(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const today = () => toDateString(new Date());
export const nowLocal = () => toLocalString(new Date());

export function addDays(date: string, days: number): string {
  const d = parseLocal(date);
  d.setDate(d.getDate() + days);
  return toDateString(d);
}

export const formatDate = (value: string) =>
  parseLocal(value).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

export const formatDateShort = (value: string) =>
  parseLocal(value).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const formatTime = (value: string) => value.slice(11, 16);

export const formatDateTime = (value: string) => `${formatDateShort(value)}, ${formatTime(value)}`;

export const formatWeekday = (value: string) => parseLocal(value).toLocaleDateString('uk-UA', { weekday: 'long' });

export const WEEKDAYS = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Субота'];
export const WEEKDAYS_SHORT = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
/** Порядок днів у тижні для українського користувача: Пн … Нд. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Заплановано',
  CONFIRMED: 'Підтверджено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Скасовано',
  NO_SHOW: 'Неявка',
};

export const NOTIFY_LABELS = { EMAIL: 'E-mail', SMS: 'SMS', BOTH: 'E-mail і SMS' } as const;

export const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('');

export function pluralize(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
