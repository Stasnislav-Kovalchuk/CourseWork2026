/**
 * Робота з локальним часом клініки.
 * У БД час зберігається рядком 'YYYY-MM-DDTHH:mm' без часової зони,
 * тому рядки можна порівнювати звичайним < і > (лексикографічно = хронологічно).
 */

const pad = (n: number): string => String(n).padStart(2, '0');

export function toLocalString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseLocal(value: string): Date {
  const [datePart, timePart = '00:00'] = value.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm] = timePart.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export function nowLocal(): string {
  return toLocalString(new Date());
}

export function addMinutes(value: string, minutes: number): string {
  const d = parseLocal(value);
  d.setMinutes(d.getMinutes() + minutes);
  return toLocalString(d);
}

/** 'YYYY-MM-DD' + days -> 'YYYY-MM-DD' */
export function addDays(date: string, days: number): string {
  const d = parseLocal(date);
  d.setDate(d.getDate() + days);
  return toDateString(d);
}

/** День тижня як у JS: 0 — неділя, 1 — понеділок, ..., 6 — субота. */
export function weekdayOf(value: string): number {
  return parseLocal(value).getDay();
}

/** 'HH:mm' -> хвилини від початку доби. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** хвилини від початку доби -> 'HH:mm' */
export function minutesToTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function isValidLocalDateTime(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && !Number.isNaN(parseLocal(value).getTime());
}

export function isValidDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseLocal(value).getTime());
}
