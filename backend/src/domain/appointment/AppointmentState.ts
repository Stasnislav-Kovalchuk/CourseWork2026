import { DomainError } from '../../shared/errors';
import { nowLocal } from '../../shared/time';
import type { AppointmentStatus } from '../types';
import type { Appointment } from './Appointment';

/**
 * Патерн State (GoF): поведінка запису залежить від його поточного стану.
 * Кожен стан сам знає, які переходи дозволені. Усе, що не перевизначено,
 * за замовчуванням кидає DomainError.
 *
 *   SCHEDULED --confirm--> CONFIRMED --complete--> COMPLETED
 *       |                      |  \--markNoShow--> NO_SHOW
 *       \--cancel--> CANCELLED <--cancel--/
 */
export abstract class AppointmentState {
  abstract readonly status: AppointmentStatus;

  /** Чи займає запис слот у розкладі лікаря. */
  isActive(): boolean {
    return false;
  }

  confirm(_appointment: Appointment): void {
    throw this.reject('підтвердити');
  }

  complete(_appointment: Appointment): void {
    throw this.reject('завершити');
  }

  markNoShow(_appointment: Appointment): void {
    throw this.reject('відмітити неявку для');
  }

  cancel(_appointment: Appointment, _reason: string): void {
    throw this.reject('скасувати');
  }

  protected reject(action: string): DomainError {
    return new DomainError(`Неможливо ${action} запис у статусі «${STATUS_LABELS[this.status]}»`);
  }
}

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Заплановано',
  CONFIRMED: 'Підтверджено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Скасовано',
  NO_SHOW: 'Неявка',
};

/** Завершити прийом або відмітити неявку можна лише після його початку. */
function ensureStarted(appointment: Appointment, action: string): void {
  if (appointment.startsAt > nowLocal()) {
    throw new DomainError(`Неможливо ${action} прийом, який ще не розпочався`);
  }
}

/** Скасувати можна лише прийом, який ще не почався. Минулий закривається як «Завершено» або «Неявка». */
function ensureNotStarted(appointment: Appointment): void {
  if (appointment.startsAt <= nowLocal()) {
    throw new DomainError('Неможливо скасувати прийом, який уже розпочався або минув');
  }
}

export class ScheduledState extends AppointmentState {
  readonly status = 'SCHEDULED' as const;

  isActive(): boolean {
    return true;
  }

  confirm(appointment: Appointment): void {
    appointment.transitionTo(new ConfirmedState());
  }

  cancel(appointment: Appointment, reason: string): void {
    ensureNotStarted(appointment);
    appointment.setCancelReason(reason);
    appointment.transitionTo(new CancelledState());
  }
}

export class ConfirmedState extends AppointmentState {
  readonly status = 'CONFIRMED' as const;

  isActive(): boolean {
    return true;
  }

  complete(appointment: Appointment): void {
    ensureStarted(appointment, 'завершити');
    appointment.transitionTo(new CompletedState());
  }

  markNoShow(appointment: Appointment): void {
    ensureStarted(appointment, 'відмітити неявку на');
    appointment.transitionTo(new NoShowState());
  }

  cancel(appointment: Appointment, reason: string): void {
    ensureNotStarted(appointment);
    appointment.setCancelReason(reason);
    appointment.transitionTo(new CancelledState());
  }
}

export class CompletedState extends AppointmentState {
  readonly status = 'COMPLETED' as const;
}

export class CancelledState extends AppointmentState {
  readonly status = 'CANCELLED' as const;
}

export class NoShowState extends AppointmentState {
  readonly status = 'NO_SHOW' as const;
}

/** Відновлює об'єкт стану зі статусу, збереженого в БД. */
export function stateFromStatus(status: AppointmentStatus): AppointmentState {
  switch (status) {
    case 'SCHEDULED':
      return new ScheduledState();
    case 'CONFIRMED':
      return new ConfirmedState();
    case 'COMPLETED':
      return new CompletedState();
    case 'CANCELLED':
      return new CancelledState();
    case 'NO_SHOW':
      return new NoShowState();
  }
}
