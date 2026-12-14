/**
 * Робота з локальним часом клініки.
 * У БД час зберігається рядком 'YYYY-MM-DDTHH:mm' без часової зони,
 * тому рядки можна порівнювати звичайним < і > (лексикографічно = хронологічно).
 */

const pad = (n: number): string => String(n).padStart(2, '0');

export function toLocalString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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

export function isValidLocalDateTime(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) && !Number.isNaN(parseLocal(value).getTime());
}
