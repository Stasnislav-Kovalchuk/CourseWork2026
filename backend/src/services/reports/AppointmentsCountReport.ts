import type { Database } from '../../infrastructure/database/Database';
import type { AppointmentStatus } from '../../domain/types';
import { addDays } from '../../shared/time';
import { AbstractReport, type ReportColumn, type ReportParams, type ReportResult, type ReportRow } from './AbstractReport';
import type { GroupingStrategy } from './grouping';
import { pct } from './percent';

interface AppointmentRaw {
  date: string;
  doctorName: string;
  status: AppointmentStatus;
}

/** Звіт «Кількість прийомів» за день / місяць / лікаря (Template Method + Strategy). */
export class AppointmentsCountReport extends AbstractReport<AppointmentRaw> {
  readonly type = 'appointments-count';

  constructor(
    private readonly db: Database,
    private readonly grouping: GroupingStrategy,
  ) {
    super();
  }

  protected title(): string {
    return `Кількість прийомів (групування: ${this.grouping.label.toLowerCase()})`;
  }

  protected columns(): ReportColumn[] {
    return [
      { key: 'label', label: this.grouping.label },
      { key: 'total', label: 'Усього записів' },
      { key: 'completed', label: 'Завершено' },
      { key: 'planned', label: 'Заплановано' },
      { key: 'cancelled', label: 'Скасовано' },
      { key: 'noShow', label: 'Неявки' },
    ];
  }

  protected fetch(p: ReportParams): AppointmentRaw[] {
    return this.db.connection
      .prepare(
        `SELECT a.starts_at AS date, u.full_name AS doctorName, a.status
         FROM appointments a JOIN doctors d ON d.id = a.doctor_id JOIN users u ON u.id = d.user_id
         WHERE a.starts_at >= ? AND a.starts_at < ?`,
      )
      .all(`${p.from}T00:00`, `${addDays(p.to, 1)}T00:00`) as AppointmentRaw[];
  }

  protected aggregate(raw: AppointmentRaw[], p: ReportParams): ReportRow[] {
    const empty = () => ({ total: 0, completed: 0, planned: 0, cancelled: 0, noShow: 0 });
    const groups = new Map<string, ReturnType<typeof empty>>();
    for (const key of this.grouping.allKeys(p.from, p.to) ?? []) groups.set(key, empty());
    for (const r of raw) {
      const key = this.grouping.keyOf(r);
      const g = groups.get(key) ?? empty();
      g.total += 1;
      if (r.status === 'COMPLETED') g.completed += 1;
      else if (r.status === 'CANCELLED') g.cancelled += 1;
      else if (r.status === 'NO_SHOW') g.noShow += 1;
      else g.planned += 1;
      groups.set(key, g);
    }
    const rows = [...groups.entries()].map(([key, g]) => ({ key, label: this.grouping.labelOf(key), ...g }));
    return this.grouping.id === 'doctor' ? rows.sort((a, b) => b.total - a.total) : rows;
  }

  protected summarize(rows: ReportRow[]): ReportResult['summary'] {
    const sum = (k: string) => rows.reduce((acc, r) => acc + Number(r[k]), 0);
    const total = sum('total');
    return [
      { label: 'Усього записів', value: total },
      { label: 'Завершено', value: sum('completed') },
      { label: 'Скасовано', value: sum('cancelled') },
      { label: 'Частка неявок, %', value: pct(sum('noShow'), total) },
    ];
  }

  protected extraParams(): Record<string, unknown> {
    return { groupBy: this.grouping.id };
  }
}
