/** Спільні доменні типи системи MedBook. */

export type Role = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export type AppointmentStatus = 'SCHEDULED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface User {
  id: number;
  email: string;
  passwordHash: string;
  role: Role;
  fullName: string;
  phone: string | null;
  createdAt: string;
}

export interface Patient {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  phone: string | null;
  birthDate: string;
}

export interface Specialization {
  id: number;
  name: string;
  description: string;
}

export interface WorkingHours {
  weekday: number; // 0 — неділя ... 6 — субота
  startTime: string; // 'HH:mm'
  endTime: string; // 'HH:mm'
}

export interface Doctor {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  phone: string | null;
  specializationId: number;
  specializationName: string;
  bio: string;
  experienceYears: number;
  slotMinutes: number;
  workingHours?: WorkingHours[];
}

/** Запис для відображення: разом з іменами пацієнта, лікаря і спеціалізацією. */
export interface AppointmentView {
  id: number;
  patientId: number;
  patientName: string;
  doctorId: number;
  doctorName: string;
  specializationName: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  reason: string;
  doctorNotes: string;
  cancelReason: string;
}
