import { EventBus } from './domain/events/EventBus';
import { Database } from './infrastructure/database/Database';
import { EmailNotificationCreator, SmsNotificationCreator } from './infrastructure/notifications/creators';
import { SqliteAppointmentRepository } from './infrastructure/repositories/SqliteAppointmentRepository';
import { SqliteAuditRepository } from './infrastructure/repositories/SqliteAuditRepository';
import { SqliteDoctorRepository } from './infrastructure/repositories/SqliteDoctorRepository';
import { SqliteNotificationRepository } from './infrastructure/repositories/SqliteNotificationRepository';
import { SqlitePatientRepository } from './infrastructure/repositories/SqlitePatientRepository';
import { SqliteSpecializationRepository } from './infrastructure/repositories/SqliteSpecializationRepository';
import { SqliteUserRepository } from './infrastructure/repositories/SqliteUserRepository';
import { AuthService } from './services/AuthService';
import { BookingFacade } from './services/booking/BookingFacade';
import { SlotService } from './services/booking/SlotService';
import { buildBookingChain } from './services/booking/validators';
import { ClinicAdminService } from './services/ClinicAdminService';
import { DashboardService } from './services/DashboardService';
import { NotificationService } from './services/NotificationService';
import { AuditLogObserver, PatientNotificationObserver } from './services/observers';
import { ReminderService } from './services/ReminderService';
import { ReportFactory } from './services/reports/ReportFactory';

/**
 * Composition Root — єдине місце, де створюються конкретні класи
 * і з'єднуються залежності (ручне впровадження залежностей, Dependency Injection).
 * Решта коду отримує все потрібне через конструктор і залежить лише від інтерфейсів.
 */
export function createContainer(db: Database = Database.getInstance()) {
  const events = EventBus.getInstance();

  // Репозиторії
  const users = new SqliteUserRepository(db);
  const patients = new SqlitePatientRepository(db, users);
  const doctors = new SqliteDoctorRepository(db, users);
  const specializations = new SqliteSpecializationRepository(db);
  const appointments = new SqliteAppointmentRepository(db);
  const notificationsRepo = new SqliteNotificationRepository(db);
  const audit = new SqliteAuditRepository(db);

  // Сповіщення: Factory Method створює канали (Adapter), обгорнуті в Decorator
  const notifications = new NotificationService(
    [new EmailNotificationCreator(notificationsRepo), new SmsNotificationCreator(notificationsRepo)],
    users,
    patients,
  );

  // Запис на прийом: Facade над Chain of Responsibility, Builder, State і Observer
  const booking = new BookingFacade(
    appointments,
    doctors,
    patients,
    buildBookingChain(doctors, patients, appointments),
    new SlotService(doctors, appointments),
    events,
  );

  const auth = new AuthService(users, patients, doctors, events);
  const clinicAdmin = new ClinicAdminService(users, doctors, specializations, appointments);
  const reminders = new ReminderService(appointments, patients, notifications, events);
  const reports = new ReportFactory(db);
  const dashboard = new DashboardService(db);

  // Спостерігачі (Observer): журнал бачить усі події, пацієнт отримує повідомлення про свої.
  // Шина спільна на весь процес, тому спершу прибираємо підписників попереднього контейнера,
  // інакше кожен новий контейнер додавав би ще одну копію спостерігачів.
  events.clear();
  events.subscribe('*', new AuditLogObserver(audit));
  const patientObserver = new PatientNotificationObserver(appointments, patients, notifications);
  for (const type of [
    'PATIENT_REGISTERED',
    'APPOINTMENT_BOOKED',
    'APPOINTMENT_CONFIRMED',
    'APPOINTMENT_CANCELLED',
    'APPOINTMENT_COMPLETED',
  ] as const) {
    events.subscribe(type, patientObserver);
  }

  return {
    db,
    events,
    repositories: { users, patients, doctors, specializations, appointments, notifications: notificationsRepo, audit },
    services: { auth, booking, clinicAdmin, reminders, reports, dashboard, notifications },
  };
}

export type Container = ReturnType<typeof createContainer>;
