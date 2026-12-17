import { addDays, parseLocal } from '../../shared/time';

/** Запис, який можна згрупувати: момент часу + (необов'язково) лікар. */
export interface GroupableRecord {
  date: string; // 'YYYY-MM-DDTHH:mm'
  doctorName?: string;
}

/**
 * Патерн Strategy (GoF) — спосіб групування даних у звіті.
 * Звіт отримує одну зі стратегій (за днем, місяцем чи лікарем), обрану під час
 * виконання, і не змінюється, коли додається новий спосіб групування.
 */
export interface GroupingStrategy {
  readonly id: 'day' | 'month' | 'doctor';
  readonly label: string;
  keyOf(record: GroupableRecord): string;
  labelOf(key: string): string;
  /** Усі ключі періоду, щоб на графіку не було «дірок». null, якщо ключі не часові. */
  allKeys(from: string, to: string): string[] | null;
}

const MONTHS = ['січ', 'лют', 'бер', 'кві', 'тра', 'чер', 'лип', 'сер', 'вер', 'жов', 'лис', 'гру'];

export class ByDayStrategy implements GroupingStrategy {
  readonly id = 'day' as const;
  readonly label = 'День';

  keyOf(record: GroupableRecord): string {
    return record.date.slice(0, 10);
  }

  labelOf(key: string): string {
    const d = parseLocal(key);
    return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  allKeys(from: string, to: string): string[] {
    const keys: string[] = [];
    for (let d = from; d <= to && keys.length < 400; d = addDays(d, 1)) keys.push(d);
    return keys;
  }
}

export class ByMonthStrategy implements GroupingStrategy {
  readonly id = 'month' as const;
  readonly label = 'Місяць';

  keyOf(record: GroupableRecord): string {
    return record.date.slice(0, 7);
  }

  labelOf(key: string): string {
    const [y, m] = key.split('-').map(Number);
    return `${MONTHS[m - 1]} ${y}`;
  }

  allKeys(from: string, to: string): string[] {
    const keys: string[] = [];
    let [y, m] = from.slice(0, 7).split('-').map(Number);
    const last = to.slice(0, 7);
    for (;;) {
      const key = `${y}-${String(m).padStart(2, '0')}`;
      if (key > last || keys.length > 120) break;
      keys.push(key);
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
    return keys;
  }
}

export class ByDoctorStrategy implements GroupingStrategy {
  readonly id = 'doctor' as const;
  readonly label = 'Лікар';

  keyOf(record: GroupableRecord): string {
    return record.doctorName ?? '—';
  }

  labelOf(key: string): string {
    return key;
  }

  allKeys(): null {
    return null;
  }
}

export const GROUPING_STRATEGIES: Record<GroupingStrategy['id'], () => GroupingStrategy> = {
  day: () => new ByDayStrategy(),
  month: () => new ByMonthStrategy(),
  doctor: () => new ByDoctorStrategy(),
};
