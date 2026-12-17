import type { DoctorData, DoctorFilter, DoctorRepository, NewUser } from '../../domain/repositories';
import type { Doctor, WorkingHours } from '../../domain/types';
import { Database } from '../database/Database';
import { SqliteUserRepository } from './SqliteUserRepository';

interface DoctorRow {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  specialization_id: number;
  specialization_name: string;
  bio: string;
  experience_years: number;
  slot_minutes: number;
  is_active: number;
}

const toDoctor = (r: DoctorRow): Doctor => ({
  id: r.id,
  userId: r.user_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  specializationId: r.specialization_id,
  specializationName: r.specialization_name,
  bio: r.bio,
  experienceYears: r.experience_years,
  slotMinutes: r.slot_minutes,
  isActive: r.is_active === 1,
});

const BASE_SELECT = `
  SELECT d.id, d.user_id, u.full_name, u.email, u.phone, d.specialization_id,
         s.name AS specialization_name, d.bio, d.experience_years, d.slot_minutes, d.is_active
  FROM doctors d
  JOIN users u ON u.id = d.user_id
  JOIN specializations s ON s.id = d.specialization_id`;

export class SqliteDoctorRepository implements DoctorRepository {
  constructor(
    private readonly db: Database,
    private readonly users: SqliteUserRepository,
  ) {}

  /** Каталог лікарів: фільтр за спеціалізацією і пошук за ПІБ або назвою спеціалізації (без урахування регістру). */
  findAll(filter: DoctorFilter = {}): Doctor[] {
    const rows = this.db.connection
      .prepare(
        `${BASE_SELECT}
         WHERE (@spec IS NULL OR d.specialization_id = @spec)
           AND (@search IS NULL OR ulower(u.full_name) LIKE @search OR ulower(s.name) LIKE @search)
           AND (@all = 1 OR d.is_active = 1)
         ORDER BY u.full_name`,
      )
      .all({
        spec: filter.specializationId ?? null,
        search: filter.search?.trim() ? `%${filter.search.trim().toLowerCase()}%` : null,
        all: filter.includeInactive ? 1 : 0,
      }) as DoctorRow[];
    return rows.map(toDoctor);
  }

  findById(id: number): Doctor | null {
    const row = this.db.connection.prepare(`${BASE_SELECT} WHERE d.id = ?`).get(id) as DoctorRow | undefined;
    return row ? { ...toDoctor(row), workingHours: this.getWorkingHours(id) } : null;
  }

  findByUserId(userId: number): Doctor | null {
    const row = this.db.connection.prepare(`${BASE_SELECT} WHERE d.user_id = ?`).get(userId) as DoctorRow | undefined;
    return row ? { ...toDoctor(row), workingHours: this.getWorkingHours(row.id) } : null;
  }

  create(user: NewUser, data: DoctorData): Doctor {
    return this.db.transaction(() => {
      const created = this.users.create(user);
      const result = this.db.connection
        .prepare(
          `INSERT INTO doctors (user_id, specialization_id, bio, experience_years, slot_minutes, is_active)
           VALUES (@userId, @specializationId, @bio, @experienceYears, @slotMinutes, @isActive)`,
        )
        .run({ ...data, userId: created.id, isActive: data.isActive ? 1 : 0 });
      return this.findById(Number(result.lastInsertRowid))!;
    });
  }

  update(id: number, data: Partial<DoctorData> & { fullName?: string; phone?: string | null }): void {
    const doctor = this.findById(id);
    if (!doctor) return;
    this.db.transaction(() => {
      this.users.update(doctor.userId, { fullName: data.fullName, phone: data.phone });
      this.db.connection
        .prepare(
          `UPDATE doctors SET specialization_id = @specializationId, bio = @bio, experience_years = @experienceYears,
                  slot_minutes = @slotMinutes, is_active = @isActive
           WHERE id = @id`,
        )
        .run({
          id,
          specializationId: data.specializationId ?? doctor.specializationId,
          bio: data.bio ?? doctor.bio,
          experienceYears: data.experienceYears ?? doctor.experienceYears,
          slotMinutes: data.slotMinutes ?? doctor.slotMinutes,
          isActive: (data.isActive ?? doctor.isActive) ? 1 : 0,
        });
    });
  }

  /** Графік роботи, відсортований з понеділка (1) по неділю (0). */
  getWorkingHours(doctorId: number): WorkingHours[] {
    return this.db.connection
      .prepare(
        `SELECT weekday, start_time AS startTime, end_time AS endTime
         FROM working_hours WHERE doctor_id = ? ORDER BY (weekday + 6) % 7`,
      )
      .all(doctorId) as WorkingHours[];
  }

  /** Повністю замінює графік лікаря. */
  setWorkingHours(doctorId: number, hours: WorkingHours[]): void {
    this.db.transaction(() => {
      this.db.connection.prepare('DELETE FROM working_hours WHERE doctor_id = ?').run(doctorId);
      const insert = this.db.connection.prepare(
        'INSERT INTO working_hours (doctor_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)',
      );
      for (const h of hours) insert.run(doctorId, h.weekday, h.startTime, h.endTime);
    });
  }
}
