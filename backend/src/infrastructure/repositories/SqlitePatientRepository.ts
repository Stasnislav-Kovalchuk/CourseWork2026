import type { NewUser, PatientRepository } from '../../domain/repositories';
import type { Patient } from '../../domain/types';
import { Database } from '../database/Database';
import { SqliteUserRepository } from './SqliteUserRepository';

interface PatientRow {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  birth_date: string;
}

const toPatient = (r: PatientRow): Patient => ({
  id: r.id,
  userId: r.user_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  birthDate: r.birth_date,
});

const BASE_SELECT = `
  SELECT p.id, p.user_id, u.full_name, u.email, u.phone, p.birth_date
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
  create(user: NewUser, birthDate: string): Patient {
    return this.db.transaction(() => {
      const created = this.users.create(user);
      const result = this.db.connection
        .prepare('INSERT INTO patients (user_id, birth_date) VALUES (?, ?)')
        .run(created.id, birthDate);
      return this.findById(Number(result.lastInsertRowid))!;
    });
  }
}
