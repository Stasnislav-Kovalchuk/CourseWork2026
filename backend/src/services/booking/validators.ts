import { config } from '../../config';
import type { AppointmentRepository, DoctorRepository, PatientRepository } from '../../domain/repositories';
import type { Doctor, Patient } from '../../domain/types';
import { DomainError, NotFoundError, ValidationError } from '../../shared/errors';
import {
  addDays,
  addMinutes,
  isValidLocalDateTime,
  nowLocal,
  timeToMinutes,
  toDateString,
  weekdayOf,
} from '../../shared/time';

/** Запит на запис до лікаря. */
export interface BookingRequest {
  patientId: number;
  doctorId: number;
  startsAt: string;
  reason?: string;
}

/** Контекст, який валідатори доповнюють по ходу ланцюжка (лікар, пацієнт, час завершення). */
export interface BookingContext {
  request: BookingRequest;
  doctor?: Doctor;
  patient?: Patient;
  endsAt?: string;
}

/**
 * Патерн Chain of Responsibility (GoF).
 * Кожен валідатор перевіряє одне правило і передає запит наступному.
 * На першому порушенні ланцюжок зупиняється з помилкою.
 * Правило можна додати, прибрати чи переставити, не змінюючи BookingFacade.
 */
export abstract class BookingValidator {
  private next: BookingValidator | null = null;

  /** Повертає наступний валідатор, тому ланцюжок можна будувати через .setNext().setNext() */
  setNext(next: BookingValidator): BookingValidator {
    this.next = next;
    return next;
  }

  handle(context: BookingContext): void {
    this.check(context);
    this.next?.handle(context);
  }

  protected abstract check(context: BookingContext): void;
}

/** 1. Пацієнт і лікар існують, лікар приймає пацієнтів. */
export class ParticipantsValidator extends BookingValidator {
  constructor(
    private readonly doctors: DoctorRepository,
    private readonly patients: PatientRepository,
  ) {
    super();
  }

  protected check(ctx: BookingContext): void {
    const patient = this.patients.findById(ctx.request.patientId);
    if (!patient) throw new NotFoundError('Пацієнта');
    const doctor = this.doctors.findById(ctx.request.doctorId);
    if (!doctor) throw new NotFoundError('Лікаря');
    if (!doctor.isActive) throw new DomainError('Лікар тимчасово не приймає пацієнтів');
    ctx.patient = patient;
    ctx.doctor = doctor;
  }
}

/** 2. Правильний формат часу, час у майбутньому і не далі ніж maxBookingDaysAhead днів. */
export class TimeWindowValidator extends BookingValidator {
  protected check(ctx: BookingContext): void {
    const { startsAt } = ctx.request;
    if (!isValidLocalDateTime(startsAt)) throw new ValidationError('Некоректний формат дати/часу');
    if (startsAt <= nowLocal()) throw new DomainError('Неможливо записатися на час, що вже минув');
    const limit = addDays(toDateString(new Date()), config.maxBookingDaysAhead);
    if (startsAt.slice(0, 10) > limit) {
      throw new DomainError(`Запис можливий не більше ніж на ${config.maxBookingDaysAhead} днів наперед`);
    }
    ctx.endsAt = addMinutes(startsAt, ctx.doctor!.slotMinutes);
  }
}

/** 3. Час у робочих годинах лікаря і збігається з сіткою слотів. */
export class WorkingHoursValidator extends BookingValidator {
  constructor(private readonly doctors: DoctorRepository) {
    super();
  }

  protected check(ctx: BookingContext): void {
    const doctor = ctx.doctor!;
    const hours = this.doctors.getWorkingHours(doctor.id).find((h) => h.weekday === weekdayOf(ctx.request.startsAt));
    if (!hours) throw new DomainError('Лікар не працює в обраний день');

    const start = timeToMinutes(ctx.request.startsAt.slice(11));
    const dayStart = timeToMinutes(hours.startTime);
    const dayEnd = timeToMinutes(hours.endTime);
    if (start < dayStart || start + doctor.slotMinutes > dayEnd) {
      throw new DomainError(`Обраний час поза робочими годинами лікаря (${hours.startTime}–${hours.endTime})`);
    }
    if ((start - dayStart) % doctor.slotMinutes !== 0) {
      throw new DomainError('Обраний час не відповідає сітці прийому лікаря');
    }
  }
}

/** 4. Слот лікаря вільний. */
export class SlotAvailabilityValidator extends BookingValidator {
  constructor(private readonly appointments: AppointmentRepository) {
    super();
  }

  protected check(ctx: BookingContext): void {
    const busy = this.appointments.findActiveForDoctor(ctx.request.doctorId, ctx.request.startsAt, ctx.endsAt!);
    if (busy.length > 0) throw new DomainError('Цей час уже зайнятий. Оберіть інший слот');
  }
}

/** 5. У пацієнта немає іншого запису на цей самий час (до іншого лікаря). */
export class PatientOverlapValidator extends BookingValidator {
  constructor(private readonly appointments: AppointmentRepository) {
    super();
  }

  protected check(ctx: BookingContext): void {
    const overlapping = this.appointments.findActiveForPatient(ctx.request.patientId, ctx.request.startsAt, ctx.endsAt!);
    if (overlapping.length > 0) throw new DomainError('У вас уже є інший запис на цей час');
  }
}

/** 6. Не більше maxAppointmentsPerDay записів на день і не двічі до одного лікаря за день. */
export class DailyLimitValidator extends BookingValidator {
  constructor(private readonly appointments: AppointmentRepository) {
    super();
  }

  protected check(ctx: BookingContext): void {
    const day = ctx.request.startsAt.slice(0, 10);
    const sameDay = this.appointments.findActiveForPatient(ctx.request.patientId, `${day}T00:00`, `${addDays(day, 1)}T00:00`);
    if (sameDay.length >= config.maxAppointmentsPerDay) {
      throw new DomainError(`Не більше ${config.maxAppointmentsPerDay} записів на один день`);
    }
    if (sameDay.some((a) => a.doctorId === ctx.request.doctorId)) {
      throw new DomainError('Ви вже записані до цього лікаря на обраний день');
    }
  }
}

/** Збирає ланцюжок у потрібному порядку і повертає його початок. */
export function buildBookingChain(
  doctors: DoctorRepository,
  patients: PatientRepository,
  appointments: AppointmentRepository,
): BookingValidator {
  const head = new ParticipantsValidator(doctors, patients);
  head
    .setNext(new TimeWindowValidator())
    .setNext(new WorkingHoursValidator(doctors))
    .setNext(new SlotAvailabilityValidator(appointments))
    .setNext(new PatientOverlapValidator(appointments))
    .setNext(new DailyLimitValidator(appointments));
  return head;
}
