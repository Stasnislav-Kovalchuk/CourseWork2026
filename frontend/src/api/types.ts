export type Role = 'PATIENT' | 'DOCTOR' | 'ADMIN';
export type NotifyPreference = 'EMAIL' | 'SMS' | 'BOTH';
export type AppointmentStatus = 'SCHEDULED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export interface User {
  id: number;
  email: string;
  role: Role;
  fullName: string;
  phone: string | null;
  patientId?: number;
  doctorId?: number;
}

export interface Specialization {
  id: number;
  name: string;
  description: string;
  doctorsCount: number;
}

export interface WorkingHours {
  weekday: number;
  startTime: string;
  endTime: string;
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
  isActive: boolean;
  workingHours?: WorkingHours[];
}

export interface Slot {
  startsAt: string;
  endsAt: string;
  available: boolean;
}

export interface Appointment {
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

export interface Patient {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  phone: string | null;
  birthDate: string;
  notifyPreference: NotifyPreference;
}

export interface NotificationItem {
  id: number;
  userId: number;
  userName?: string;
  channel: 'EMAIL' | 'SMS';
  recipient: string;
  subject: string;
  body: string;
  status: 'SENT' | 'FAILED';
  createdAt: string;
}

export interface AuditItem {
  id: number;
  eventType: string;
  entityId: number | null;
  details: string;
  createdAt: string;
}

export interface ReportResult {
  type: string;
  title: string;
  params: { from: string; to: string; groupBy?: string };
  columns: { key: string; label: string }[];
  rows: Record<string, string | number>[];
  summary: { label: string; value: string | number }[];
  generatedAt: string;
}

export interface AdminStats {
  doctors: number;
  patients: number;
  specializations: number;
  appointmentsToday: number;
  upcoming: number;
  notificationsSent: number;
}
