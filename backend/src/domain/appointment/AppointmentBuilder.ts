import { ValidationError } from '../../shared/errors';
import { addMinutes, isValidLocalDateTime, nowLocal } from '../../shared/time';
import { Appointment } from './Appointment';

/**
 * Патерн Builder (GoF): покрокове створення нового запису.
 * Частину полів (час завершення, початковий статус, дати) Builder обчислює сам,
 * а build() перевіряє, що всі обов'язкові дані задані.
 *
 *   new AppointmentBuilder().forPatient(1).withDoctor(2).at('2026-12-20T10:00').lasting(30).build()
 */
export class AppointmentBuilder {
  private patientId?: number;
  private doctorId?: number;
  private startsAt?: string;
  private durationMinutes = 30;
  private reason = '';

  forPatient(patientId: number): this {
    this.patientId = patientId;
    return this;
  }

  withDoctor(doctorId: number): this {
    this.doctorId = doctorId;
    return this;
  }

  at(startsAt: string): this {
    this.startsAt = startsAt;
    return this;
  }

  lasting(minutes: number): this {
    this.durationMinutes = minutes;
    return this;
  }

  withReason(reason: string | undefined): this {
    this.reason = (reason ?? '').trim();
    return this;
  }

  build(): Appointment {
    if (!this.patientId) throw new ValidationError('Не вказано пацієнта');
    if (!this.doctorId) throw new ValidationError('Не вказано лікаря');
    if (!this.startsAt || !isValidLocalDateTime(this.startsAt)) {
      throw new ValidationError('Некоректний час прийому (очікується YYYY-MM-DDTHH:mm)');
    }
    if (this.durationMinutes <= 0) throw new ValidationError('Тривалість прийому має бути додатною');

    const now = nowLocal();
    return new Appointment({
      id: null,
      patientId: this.patientId,
      doctorId: this.doctorId,
      startsAt: this.startsAt,
      endsAt: addMinutes(this.startsAt, this.durationMinutes),
      status: 'SCHEDULED',
      reason: this.reason,
      doctorNotes: '',
      cancelReason: '',
      reminderSent: false,
      createdAt: now,
      updatedAt: now,
    });
  }
}
