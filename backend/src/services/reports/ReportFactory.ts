import type { Database } from '../../infrastructure/database/Database';
import { ValidationError } from '../../shared/errors';
import type { AbstractReport } from './AbstractReport';
import { AppointmentsCountReport } from './AppointmentsCountReport';
import { DoctorWorkloadReport } from './DoctorWorkloadReport';
import { GROUPING_STRATEGIES, type GroupingStrategy } from './grouping';
import { NewPatientsReport } from './NewPatientsReport';

export type ReportType = 'appointments-count' | 'doctor-workload' | 'new-patients';

/** Створює звіт потрібного типу з потрібною стратегією групування. */
export class ReportFactory {
  constructor(private readonly db: Database) {}

  create(type: string, groupBy = 'day'): AbstractReport<unknown> {
    const strategy = GROUPING_STRATEGIES[groupBy as GroupingStrategy['id']];
    if (!strategy) throw new ValidationError(`Невідоме групування: ${groupBy}`);
    switch (type as ReportType) {
      case 'appointments-count':
        return new AppointmentsCountReport(this.db, strategy());
      case 'doctor-workload':
        return new DoctorWorkloadReport(this.db);
      case 'new-patients':
        return new NewPatientsReport(this.db, strategy());
      default:
        throw new ValidationError(`Невідомий тип звіту: ${type}`);
    }
  }
}
