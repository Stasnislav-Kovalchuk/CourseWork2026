import type { Database } from '../../infrastructure/database/Database';
import type { WorkingHours } from '../../domain/types';
import { addDays, timeToMinutes, weekdayOf } from '../../shared/time';
import { AbstractReport, type ReportColumn, type ReportParams, type ReportResult, type ReportRow } from './AbstractReport';
import { pct } from './percent';

interface WorkloadRaw {
  doctorId: number;
  doctorName: string;
  specialization: string;
  slotMinutes: number;
  hours: WorkingHours[];
  booked: number;
  completed: number;
  noShow: number;
}

/** Звіт «Завантаженість лікарів»: зайняті слоти відносно доступних за графіком (Template Method). */
export class DoctorWorkloadReport extends AbstractReport<WorkloadRaw> {
  readonly type = 'doctor-workload';

  constructor(private readonly db: Database) {
    super();
  }

  protected title(): string {
    return 'Статистика завантаженості лікарів';
  }

  protected columns(): ReportColumn[] {
    return [
      { key: 'doctorName', label: 'Лікар' },
      { key: 'specialization', label: 'Спеціалізація' },
      { key: 'capacity', label: 'Доступно слотів' },
      { key: 'booked', label: 'Зайнято слотів' },
      { key: 'completed', label: 'Проведено прийомів' },
      { key: 'utilization', label: 'Завантаженість, %' },
    ];
  }

  protected fetch(p: ReportParams): WorkloadRaw[] {
    // Один прохід по записам періоду: LEFT JOIN + SUM(CASE ...) замість окремого підзапиту на кожен показник.
    const doctors = this.db.connection
      .prepare(
        `SELECT d.id AS doctorId, u.full_name AS doctorName, s.name AS specialization, d.slot_minutes AS slotMinutes,
                COALESCE(SUM(CASE WHEN a.status != 'CANCELLED' THEN 1 ELSE 0 END), 0) AS booked,
                COALESCE(SUM(CASE WHEN a.status = 'COMPLETED' THEN 1 ELSE 0 END), 0) AS completed,
                COALESCE(SUM(CASE WHEN a.status = 'NO_SHOW' THEN 1 ELSE 0 END), 0) AS noShow
         FROM doctors d
         JOIN users u ON u.id = d.user_id
         JOIN specializations s ON s.id = d.specialization_id
         LEFT JOIN appointments a ON a.doctor_id = d.id AND a.starts_at >= @from AND a.starts_at < @to
         GROUP BY d.id`,
      )
      .all({ from: `${p.from}T00:00`, to: `${addDays(p.to, 1)}T00:00` }) as Omit<WorkloadRaw, 'hours'>[];
    const hoursStmt = this.db.connection.prepare(
      'SELECT weekday, start_time AS startTime, end_time AS endTime FROM working_hours WHERE doctor_id = ?',
    );
    return doctors.map((d) => ({ ...d, hours: hoursStmt.all(d.doctorId) as WorkingHours[] }));
  }

  protected aggregate(raw: WorkloadRaw[], p: ReportParams): ReportRow[] {
    return raw
      .map((d) => {
        const capacity = this.capacity(d, p);
        return {
          doctorId: d.doctorId,
          doctorName: d.doctorName,
          specialization: d.specialization,
          capacity,
          booked: d.booked,
          completed: d.completed,
          noShow: d.noShow,
          utilization: pct(d.booked, capacity),
        };
      })
      .sort((a, b) => b.utilization - a.utilization);
  }

  protected summarize(rows: ReportRow[]): ReportResult['summary'] {
    const capacity = rows.reduce((s, r) => s + Number(r.capacity), 0);
    const booked = rows.reduce((s, r) => s + Number(r.booked), 0);
    const busiest = rows[0];
    return [
      { label: 'Лікарів у звіті', value: rows.length },
      { label: 'Середня завантаженість, %', value: pct(booked, capacity) },
      { label: 'Найбільш завантажений', value: busiest ? `${busiest.doctorName} (${busiest.utilization}%)` : '—' },
    ];
  }

  /** Скільки слотів лікар мав у періоді за своїм тижневим графіком. */
  private capacity(d: WorkloadRaw, p: ReportParams): number {
    let total = 0;
    for (let day = p.from; day <= p.to; day = addDays(day, 1)) {
      const h = d.hours.find((x) => x.weekday === weekdayOf(`${day}T00:00`));
      if (h) total += Math.floor((timeToMinutes(h.endTime) - timeToMinutes(h.startTime)) / d.slotMinutes);
    }
    return total;
  }
}
