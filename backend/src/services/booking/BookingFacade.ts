import { Appointment } from '../../domain/appointment/Appointment';
import { AppointmentBuilder } from '../../domain/appointment/AppointmentBuilder';
import type { DomainEventType, EventBus } from '../../domain/events/EventBus';
import type { AppointmentRepository, DoctorRepository, PatientRepository } from '../../domain/repositories';
import type { AppointmentView, Role, Slot } from '../../domain/types';
import { ForbiddenError, NotFoundError } from '../../shared/errors';
import { nowLocal } from '../../shared/time';
import type { SlotService } from './SlotService';
import type { BookingContext, BookingRequest, BookingValidator } from './validators';

/** Хто виконує дію: потрібно для перевірки прав. */
export interface Actor {
  userId: number;
  role: Role;
}

export type StatusAction = 'confirm' | 'complete' | 'no-show';

/**
 * Патерн Facade (GoF) — одна проста точка входу в підсистему запису.
 * REST-контролерам не треба знати про ланцюжок валідаторів, Builder, State,
 * репозиторії і шину подій: фасад координує їх і дає кілька зрозумілих операцій.
 */
export class BookingFacade {
  constructor(
    private readonly appointments: AppointmentRepository,
    private readonly doctors: DoctorRepository,
    private readonly patients: PatientRepository,
    private readonly validationChain: BookingValidator,
    private readonly slots: SlotService,
    private readonly events: EventBus,
  ) {}

  getAvailableSlots(doctorId: number, date: string): Slot[] {
    return this.slots.getSlots(doctorId, date);
  }

  /** Один запис з перевіркою, що користувач має до нього доступ. */
  getForActor(appointmentId: number, actor: Actor): AppointmentView {
    const appointment = this.load(appointmentId);
    this.authorize(appointment, actor, ['PATIENT', 'DOCTOR', 'ADMIN']);
    return this.appointments.findViewById(appointmentId)!;
  }

  async book(request: BookingRequest, actor: Actor): Promise<AppointmentView> {
    const context: BookingContext = { request };
    this.validationChain.handle(context); // Chain of Responsibility

    const appointment = new AppointmentBuilder() // Builder
      .forPatient(request.patientId)
      .withDoctor(request.doctorId)
      .at(request.startsAt)
      .lasting(context.doctor!.slotMinutes)
      .withReason(request.reason)
      .build();

    this.appointments.save(appointment);
    await this.publish('APPOINTMENT_BOOKED', appointment, actor); // Observer
    return this.appointments.findViewById(appointment.id!)!;
  }

  async cancel(appointmentId: number, actor: Actor, reason = ''): Promise<AppointmentView> {
    const appointment = this.load(appointmentId);
    this.authorize(appointment, actor, ['PATIENT', 'DOCTOR', 'ADMIN']);
    const by = actor.role === 'PATIENT' ? 'пацієнтом' : actor.role === 'DOCTOR' ? 'лікарем' : 'адміністратором';
    appointment.cancel(reason.trim() || `Скасовано ${by}`); // State
    this.appointments.save(appointment);
    await this.publish('APPOINTMENT_CANCELLED', appointment, actor);
    return this.appointments.findViewById(appointmentId)!;
  }

  /** Підтвердити, завершити або відмітити неявку. Доступно лікарю цього запису та адміністратору. */
  async changeStatus(appointmentId: number, action: StatusAction, actor: Actor): Promise<AppointmentView> {
    const appointment = this.load(appointmentId);
    this.authorize(appointment, actor, ['DOCTOR', 'ADMIN']);
    const transitions: Record<StatusAction, { run: () => void; event: DomainEventType }> = {
      confirm: { run: () => appointment.confirm(), event: 'APPOINTMENT_CONFIRMED' },
      complete: { run: () => appointment.complete(), event: 'APPOINTMENT_COMPLETED' },
      'no-show': { run: () => appointment.markNoShow(), event: 'APPOINTMENT_NO_SHOW' },
    };
    const transition = transitions[action];
    transition.run(); // State: недопустимий перехід кидає DomainError
    this.appointments.save(appointment);
    await this.publish(transition.event, appointment, actor);
    return this.appointments.findViewById(appointmentId)!;
  }

  updateNotes(appointmentId: number, notes: string, actor: Actor): AppointmentView {
    const appointment = this.load(appointmentId);
    this.authorize(appointment, actor, ['DOCTOR', 'ADMIN']);
    appointment.setNotes(notes);
    this.appointments.save(appointment);
    return this.appointments.findViewById(appointmentId)!;
  }

  private load(id: number): Appointment {
    const appointment = this.appointments.findById(id);
    if (!appointment) throw new NotFoundError('Запис');
    return appointment;
  }

  /** Пацієнт може діяти лише зі своїми записами, лікар лише з записами до себе. */
  private authorize(appointment: Appointment, actor: Actor, allowed: Role[]): void {
    if (!allowed.includes(actor.role)) throw new ForbiddenError();
    if (actor.role === 'PATIENT' && this.patients.findByUserId(actor.userId)?.id !== appointment.patientId) {
      throw new ForbiddenError('Це не ваш запис');
    }
    if (actor.role === 'DOCTOR' && this.doctors.findByUserId(actor.userId)?.id !== appointment.doctorId) {
      throw new ForbiddenError('Запис належить іншому лікарю');
    }
  }

  private publish(type: DomainEventType, appointment: Appointment, actor: Actor): Promise<void> {
    return this.events.publish({
      type,
      entityId: appointment.id!,
      actorUserId: actor.userId,
      payload: { status: appointment.status, startsAt: appointment.startsAt, doctorId: appointment.doctorId },
      occurredAt: nowLocal(),
    });
  }
}
