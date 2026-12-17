import type { Database } from '../../infrastructure/database/Database';
import { ValidationError } from '../../shared/errors';
import { addDays } from '../../shared/time';
import { AbstractReport, type ReportColumn, type ReportParams, type ReportResult, type ReportRow } from './AbstractReport';
import type { GroupingStrategy } from './grouping';
import { pct } from './percent';

interface PatientRaw {
  date: string;
}

/** Звіт «Динаміка нових пацієнтів» за день або місяць (Template Method + Strategy). */
export class NewPatientsReport extends AbstractReport<PatientRaw> {
  readonly type = 'new-patients';
  private totalBefore = 0;

  constructor(
    private readonly db: Database,
    private readonly grouping: GroupingStrategy,
  ) {
    super();
    if (grouping.id === 'doctor') throw new ValidationError('Динаміку пацієнтів можна групувати лише за днем або місяцем');
  }

  protected title(): string {
    return `Динаміка нових пацієнтів (групування: ${this.grouping.label.toLowerCase()})`;
  }

  protected columns(): ReportColumn[] {
    return [
      { key: 'label', label: this.grouping.label },
      { key: 'count', label: 'Нових пацієнтів' },
      { key: 'cumulative', label: 'Усього пацієнтів (наростаючим підсумком)' },
    ];
  }

  protected fetch(p: ReportParams): PatientRaw[] {
    const before = this.db.connection
      .prepare('SELECT COUNT(*) AS c FROM patients pt JOIN users u ON u.id = pt.user_id WHERE u.created_at < ?')
      .get(`${p.from}T00:00`) as { c: number };
    this.totalBefore = before.c;
    return this.db.connection
      .prepare(
        `SELECT u.created_at AS date FROM patients pt JOIN users u ON u.id = pt.user_id
         WHERE u.created_at >= ? AND u.created_at < ? ORDER BY u.created_at`,
      )
      .all(`${p.from}T00:00`, `${addDays(p.to, 1)}T00:00`) as PatientRaw[];
  }

  protected aggregate(raw: PatientRaw[], p: ReportParams): ReportRow[] {
    const counts = new Map<string, number>();
    for (const key of this.grouping.allKeys(p.from, p.to) ?? []) counts.set(key, 0);
    for (const r of raw) {
      const key = this.grouping.keyOf(r);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let cumulative = this.totalBefore;
    return [...counts.entries()].map(([key, count]) => {
      cumulative += count;
      return { key, label: this.grouping.labelOf(key), count, cumulative };
    });
  }

  protected summarize(rows: ReportRow[], raw: PatientRaw[]): ReportResult['summary'] {
    const first = this.totalBefore;
    return [
      { label: 'Нових пацієнтів за період', value: raw.length },
      { label: 'Пацієнтів на кінець періоду', value: rows.at(-1)?.cumulative ?? first },
      { label: 'Приріст бази, %', value: first === 0 ? 100 : pct(raw.length, first) },
    ];
  }

  protected extraParams(): Record<string, unknown> {
    return { groupBy: this.grouping.id };
  }
}
