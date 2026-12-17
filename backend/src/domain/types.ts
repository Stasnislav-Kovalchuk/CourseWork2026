/** Спільні доменні типи системи MedBook. */

export type Role = 'PATIENT' | 'DOCTOR' | 'ADMIN';

export type ChannelType = 'EMAIL' | 'SMS';

/** Як пацієнт хоче отримувати сповіщення. */
export type NotifyPreference = 'EMAIL' | 'SMS' | 'BOTH';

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
  notifyPreference: NotifyPreference;
}

export interface Specialization {
  id: number;
  name: string;
  description: string;
  /** Кількість активних лікарів цієї спеціалізації (для каталогу). */
  doctorsCount: number;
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
  /** Неактивний лікар не показується в каталозі й не приймає нових записів, але його історія лишається. */
  isActive: boolean;
  workingHours?: WorkingHours[];
}

/** Один слот у розкладі лікаря. available = вільний і ще не минув. */
export interface Slot {
  startsAt: string;
  endsAt: string;
  available: boolean;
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

export interface NotificationRecord {
  id: number;
  userId: number;
  channel: ChannelType;
  recipient: string;
  subject: string;
  body: string;
  status: 'SENT' | 'FAILED';
  createdAt: string;
}

export interface AuditRecord {
  id: number;
  eventType: string;
  entityId: number | null;
  details: string;
  createdAt: string;
}
