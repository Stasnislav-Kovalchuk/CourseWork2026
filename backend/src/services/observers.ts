import type { DomainEvent, EventObserver } from '../domain/events/EventBus';
import type { AppointmentRepository, AuditRepository, PatientRepository } from '../domain/repositories';
import type { AppointmentView } from '../domain/types';
import { parseLocal } from '../shared/time';
import type { NotificationService } from './NotificationService';

const formatDateTime = (value: string): string =>
  parseLocal(value).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const describe = (a: AppointmentView): string =>
  `${a.doctorName} (${a.specializationName}), ${formatDateTime(a.startsAt)}`;

/** Спостерігач, який перетворює доменні події на повідомлення пацієнту. */
export class PatientNotificationObserver implements EventObserver {
  readonly name = 'PatientNotificationObserver';

  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly patients: PatientRepository,
    private readonly notifications: NotificationService,
  ) {}

  async update(event: DomainEvent): Promise<void> {
    if (event.type === 'PATIENT_REGISTERED') {
      const patient = this.patients.findById(event.entityId);
      if (patient) {
        await this.notifications.notifyUser(
          patient.userId,
          'Ласкаво просимо до MedBook',
          `Вітаємо, ${patient.fullName}! Ваш обліковий запис створено. Тепер ви можете записуватися до лікарів онлайн.`,
        );
      }
      return;
    }

    const view = this.appointments.findViewById(event.entityId);
    if (!view) return;
    const patient = this.patients.findById(view.patientId);
    if (!patient) return;

    const message = this.compose(event, view);
    if (message) await this.notifications.notifyUser(patient.userId, message.subject, message.body);
  }

  private compose(event: DomainEvent, a: AppointmentView): { subject: string; body: string } | null {
    switch (event.type) {
      case 'APPOINTMENT_BOOKED':
        return { subject: 'Запис на прийом створено', body: `Ви записані: ${describe(a)}.` };
      case 'APPOINTMENT_CONFIRMED':
        return { subject: 'Запис підтверджено', body: `Лікар підтвердив ваш прийом: ${describe(a)}.` };
      case 'APPOINTMENT_CANCELLED':
        return {
          subject: 'Запис скасовано',
          body: `Ваш запис скасовано: ${describe(a)}.${a.cancelReason ? ` Причина: ${a.cancelReason}.` : ''}`,
        };
      case 'APPOINTMENT_COMPLETED':
        return { subject: 'Дякуємо за візит', body: `Прийом завершено: ${describe(a)}. Бажаємо здоров'я!` };
      default:
        return null;
    }
  }
}

/** Спостерігач, який записує кожну подію в журнал дій (таблиця audit_log). */
export class AuditLogObserver implements EventObserver {
  readonly name = 'AuditLogObserver';

  constructor(private readonly audit: AuditRepository) {}

  update(event: DomainEvent): void {
    this.audit.create(event.type, event.entityId, { actorUserId: event.actorUserId ?? null, ...event.payload });
  }
}
