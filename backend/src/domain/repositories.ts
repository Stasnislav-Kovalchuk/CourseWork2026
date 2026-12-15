import type { Appointment } from './appointment/Appointment';
import type {
  AppointmentStatus,
  AppointmentView,
  AuditRecord,
  Doctor,
  NotificationRecord,
  NotifyPreference,
  Patient,
  Role,
  Specialization,
  User,
  WorkingHours,
} from './types';

/**
 * Інтерфейси сховищ даних (Repository).
 * Сервіси працюють лише з цими інтерфейсами і не знають про SQL,
 * а конкретні SQLite-класи підставляються під час запуску (SOLID: Dependency Inversion).
 */

export interface NewUser {
  email: string;
  passwordHash: string;
  role: Role;
  fullName: string;
  phone: string | null;
}

export interface UserRepository {
  findById(id: number): User | null;
  findByEmail(email: string): User | null;
  create(data: NewUser): User;
}

export interface PatientRepository {
  findAll(): Patient[];
  findById(id: number): Patient | null;
  findByUserId(userId: number): Patient | null;
  create(user: NewUser, birthDate: string, notifyPreference?: NotifyPreference): Patient;
}

export interface SpecializationRepository {
  findAll(): Specialization[];
  findById(id: number): Specialization | null;
  create(name: string, description: string): Specialization;
}

export interface DoctorFilter {
  specializationId?: number;
  search?: string;
}

export interface DoctorData {
  specializationId: number;
  bio: string;
  experienceYears: number;
  slotMinutes: number;
}

export interface DoctorRepository {
  findAll(filter?: DoctorFilter): Doctor[];
  findById(id: number): Doctor | null;
  findByUserId(userId: number): Doctor | null;
  create(user: NewUser, data: DoctorData): Doctor;
  getWorkingHours(doctorId: number): WorkingHours[];
  setWorkingHours(doctorId: number, hours: WorkingHours[]): void;
}

export interface AppointmentFilter {
  doctorId?: number;
  patientId?: number;
  status?: AppointmentStatus;
  from?: string; // включно
  to?: string; // не включно
}

export interface AppointmentRepository {
  findById(id: number): Appointment | null;
  save(appointment: Appointment): Appointment;
  findViews(filter: AppointmentFilter): AppointmentView[];
  /** Активні (заплановані або підтверджені) записи лікаря, що перетинають інтервал [from, to). */
  findActiveForDoctor(doctorId: number, from: string, to: string): Appointment[];
  findActiveForPatient(patientId: number, from: string, to: string): Appointment[];
  findViewById(id: number): AppointmentView | null;
  findDueForReminder(from: string, to: string): Appointment[];
}

export interface NotificationRepository {
  create(data: Omit<NotificationRecord, 'id' | 'createdAt'>): NotificationRecord;
  findByUser(userId: number, limit?: number): NotificationRecord[];
}

export interface AuditRepository {
  create(eventType: string, entityId: number | null, details: unknown): void;
  findRecent(limit?: number): AuditRecord[];
}
