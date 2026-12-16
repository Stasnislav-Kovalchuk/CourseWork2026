import type { NewUser, PatientRepository, PatientUpdate } from '../../domain/repositories';
import type { NotifyPreference, Patient } from '../../domain/types';
import { Database } from '../database/Database';
import { SqliteUserRepository } from './SqliteUserRepository';

interface PatientRow {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  birth_date: string;
  notify_preference: NotifyPreference;
}

const toPatient = (r: PatientRow): Patient => ({
  id: r.id,
  userId: r.user_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  birthDate: r.birth_date,
  notifyPreference: r.notify_preference,
});

const BASE_SELECT = `
  SELECT p.id, p.user_id, u.full_name, u.email, u.phone, p.birth_date, p.notify_preference
  FROM patients p JOIN users u ON u.id = p.user_id`;

export class SqlitePatientRepository implements PatientRepository {
  constructor(
    private readonly db: Database,
    private readonly users: SqliteUserRepository,
  ) {}

  findAll(): Patient[] {
    const rows = this.db.connection.prepare(`${BASE_SELECT} ORDER BY u.full_name`).all() as PatientRow[];
    return rows.map(toPatient);
  }

  findById(id: number): Patient | null {
    const row = this.db.connection.prepare(`${BASE_SELECT} WHERE p.id = ?`).get(id) as PatientRow | undefined;
    return row ? toPatient(row) : null;
  }

  findByUserId(userId: number): Patient | null {
    const row = this.db.connection.prepare(`${BASE_SELECT} WHERE p.user_id = ?`).get(userId) as PatientRow | undefined;
    return row ? toPatient(row) : null;
  }

  /** Створює користувача і пацієнта в одній транзакції: або обидва записи, або жодного. */
  create(user: NewUser, birthDate: string, notifyPreference: NotifyPreference = 'EMAIL'): Patient {
    return this.db.transaction(() => {
      const created = this.users.create(user);
      const result = this.db.connection
        .prepare('INSERT INTO patients (user_id, birth_date, notify_preference) VALUES (?, ?, ?)')
        .run(created.id, birthDate, notifyPreference);
      return this.findById(Number(result.lastInsertRowid))!;
    });
  }

  update(id: number, data: PatientUpdate): void {
    const patient = this.findById(id);
    if (!patient) return;
    this.db.transaction(() => {
      this.users.update(patient.userId, { fullName: data.fullName, phone: data.phone });
      this.db.connection
        .prepare('UPDATE patients SET birth_date = ?, notify_preference = ? WHERE id = ?')
        .run(data.birthDate ?? patient.birthDate, data.notifyPreference ?? patient.notifyPreference, id);
    });
  }
}
