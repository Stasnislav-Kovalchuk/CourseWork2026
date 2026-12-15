import { Appointment } from '../../domain/appointment/Appointment';
import type { AppointmentFilter, AppointmentRepository } from '../../domain/repositories';
import type { AppointmentStatus, AppointmentView } from '../../domain/types';
import { Database } from '../database/Database';

interface AppointmentRow {
  id: number;
  patient_id: number;
  doctor_id: number;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  reason: string;
  doctor_notes: string;
  cancel_reason: string;
  reminder_sent: number;
  created_at: string;
  updated_at: string;
}

interface AppointmentViewRow extends AppointmentRow {
  patient_name: string;
  doctor_name: string;
  specialization_name: string;
}

/** Статуси, у яких запис займає слот у розкладі. */
const ACTIVE_STATUSES = `('SCHEDULED', 'CONFIRMED')`;

const toEntity = (r: AppointmentRow): Appointment =>
  new Appointment({
    id: r.id,
    patientId: r.patient_id,
    doctorId: r.doctor_id,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    status: r.status,
    reason: r.reason,
    doctorNotes: r.doctor_notes,
    cancelReason: r.cancel_reason,
    reminderSent: r.reminder_sent === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });

const toView = (r: AppointmentViewRow): AppointmentView => ({
  id: r.id,
  patientId: r.patient_id,
  patientName: r.patient_name,
  doctorId: r.doctor_id,
  doctorName: r.doctor_name,
  specializationName: r.specialization_name,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  status: r.status,
  reason: r.reason,
  doctorNotes: r.doctor_notes,
  cancelReason: r.cancel_reason,
});

const VIEW_SELECT = `
  SELECT a.*, pu.full_name AS patient_name, du.full_name AS doctor_name, s.name AS specialization_name
  FROM appointments a
  JOIN patients p ON p.id = a.patient_id
  JOIN users pu ON pu.id = p.user_id
  JOIN doctors d ON d.id = a.doctor_id
  JOIN users du ON du.id = d.user_id
  JOIN specializations s ON s.id = d.specialization_id`;

export class SqliteAppointmentRepository implements AppointmentRepository {
  constructor(private readonly db: Database) {}

  findById(id: number): Appointment | null {
    const row = this.db.connection.prepare('SELECT * FROM appointments WHERE id = ?').get(id) as
      | AppointmentRow
      | undefined;
    return row ? toEntity(row) : null;
  }

  /** Новий запис (id = null) вставляється, існуючий оновлюється. */
  save(appointment: Appointment): Appointment {
    const props = appointment.toProps();
    // SQLite не має типу boolean, тому зберігаємо 0/1.
    const p = { ...props, reminderSent: props.reminderSent ? 1 : 0 };
    if (p.id === null) {
      const result = this.db.connection
        .prepare(
          `INSERT INTO appointments (patient_id, doctor_id, starts_at, ends_at, status, reason,
                                     doctor_notes, cancel_reason, reminder_sent, created_at, updated_at)
           VALUES (@patientId, @doctorId, @startsAt, @endsAt, @status, @reason,
                   @doctorNotes, @cancelReason, @reminderSent, @createdAt, @updatedAt)`,
        )
        .run(p);
      appointment.assignId(Number(result.lastInsertRowid));
    } else {
      this.db.connection
        .prepare(
          `UPDATE appointments SET status = @status, reason = @reason, doctor_notes = @doctorNotes,
                  cancel_reason = @cancelReason, reminder_sent = @reminderSent, updated_at = @updatedAt
           WHERE id = @id`,
        )
        .run(p);
    }
    return appointment;
  }

  findViews(filter: AppointmentFilter): AppointmentView[] {
    const rows = this.db.connection
      .prepare(
        `${VIEW_SELECT}
         WHERE (@doctorId IS NULL OR a.doctor_id = @doctorId)
           AND (@patientId IS NULL OR a.patient_id = @patientId)
           AND (@status IS NULL OR a.status = @status)
           AND (@from IS NULL OR a.starts_at >= @from)
           AND (@to IS NULL OR a.starts_at < @to)
         ORDER BY a.starts_at`,
      )
      .all({
        doctorId: filter.doctorId ?? null,
        patientId: filter.patientId ?? null,
        status: filter.status ?? null,
        from: filter.from ?? null,
        to: filter.to ?? null,
      }) as AppointmentViewRow[];
    return rows.map(toView);
  }

  findViewById(id: number): AppointmentView | null {
    const row = this.db.connection.prepare(`${VIEW_SELECT} WHERE a.id = ?`).get(id) as AppointmentViewRow | undefined;
    return row ? toView(row) : null;
  }

  findActiveForDoctor(doctorId: number, from: string, to: string): Appointment[] {
    const rows = this.db.connection
      .prepare(
        `SELECT * FROM appointments
         WHERE doctor_id = ? AND status IN ${ACTIVE_STATUSES} AND starts_at < ? AND ends_at > ?
         ORDER BY starts_at`,
      )
      .all(doctorId, to, from) as AppointmentRow[];
    return rows.map(toEntity);
  }

  findActiveForPatient(patientId: number, from: string, to: string): Appointment[] {
    const rows = this.db.connection
      .prepare(
        `SELECT * FROM appointments
         WHERE patient_id = ? AND status IN ${ACTIVE_STATUSES} AND starts_at < ? AND ends_at > ?
         ORDER BY starts_at`,
      )
      .all(patientId, to, from) as AppointmentRow[];
    return rows.map(toEntity);
  }

  /** Активні записи, що починаються в [from, to] і яким ще не надсилали нагадування. */
  findDueForReminder(from: string, to: string): Appointment[] {
    const rows = this.db.connection
      .prepare(
        `SELECT * FROM appointments
         WHERE status IN ${ACTIVE_STATUSES} AND reminder_sent = 0 AND starts_at >= ? AND starts_at <= ?
         ORDER BY starts_at`,
      )
      .all(from, to) as AppointmentRow[];
    return rows.map(toEntity);
  }
}
