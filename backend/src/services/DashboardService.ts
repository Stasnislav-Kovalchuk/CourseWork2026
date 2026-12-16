import type { Database } from '../infrastructure/database/Database';
import { addDays, nowLocal, toDateString } from '../shared/time';

export interface DashboardStats {
  doctors: number;
  patients: number;
  specializations: number;
  appointmentsToday: number;
  upcoming: number;
  notificationsSent: number;
}

/** Короткі лічильники для головної сторінки адміністратора. */
export class DashboardService {
  constructor(private readonly db: Database) {}

  getStats(): DashboardStats {
    const today = toDateString(new Date());
    const count = (sql: string, ...params: unknown[]): number =>
      (this.db.connection.prepare(sql).get(...params) as { c: number }).c;
    return {
      doctors: count('SELECT COUNT(*) AS c FROM doctors WHERE is_active = 1'),
      patients: count('SELECT COUNT(*) AS c FROM patients'),
      specializations: count('SELECT COUNT(*) AS c FROM specializations'),
      appointmentsToday: count(
        `SELECT COUNT(*) AS c FROM appointments WHERE status != 'CANCELLED' AND starts_at >= ? AND starts_at < ?`,
        `${today}T00:00`,
        `${addDays(today, 1)}T00:00`,
      ),
      upcoming: count(
        `SELECT COUNT(*) AS c FROM appointments WHERE status IN ('SCHEDULED', 'CONFIRMED') AND starts_at >= ?`,
        nowLocal(),
      ),
      notificationsSent: count(`SELECT COUNT(*) AS c FROM notifications WHERE status = 'SENT'`),
    };
  }
}
