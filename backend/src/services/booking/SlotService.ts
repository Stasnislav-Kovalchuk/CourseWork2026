import type { AppointmentRepository, DoctorRepository } from '../../domain/repositories';
import type { Slot } from '../../domain/types';
import { NotFoundError } from '../../shared/errors';
import { addDays, minutesToTime, nowLocal, timeToMinutes, weekdayOf } from '../../shared/time';

/**
 * Будує сітку слотів лікаря на дату з його графіка роботи
 * і позначає, які слоти вже зайняті або минули.
 */
export class SlotService {
  constructor(
    private readonly doctors: DoctorRepository,
    private readonly appointments: AppointmentRepository,
  ) {}

  getSlots(doctorId: number, date: string): Slot[] {
    const doctor = this.doctors.findById(doctorId);
    if (!doctor) throw new NotFoundError('Лікаря');
    const hours = this.doctors.getWorkingHours(doctorId).find((h) => h.weekday === weekdayOf(`${date}T00:00`));
    if (!hours || !doctor.isActive) return []; // лікар у цей день не працює або більше не приймає

    const busy = this.appointments.findActiveForDoctor(doctorId, `${date}T00:00`, `${addDays(date, 1)}T00:00`);
    const now = nowLocal();
    const slots: Slot[] = [];
    const end = timeToMinutes(hours.endTime);
    for (let m = timeToMinutes(hours.startTime); m + doctor.slotMinutes <= end; m += doctor.slotMinutes) {
      const startsAt = `${date}T${minutesToTime(m)}`;
      const endsAt = `${date}T${minutesToTime(m + doctor.slotMinutes)}`;
      const taken = busy.some((a) => a.overlaps(startsAt, endsAt));
      slots.push({ startsAt, endsAt, available: !taken && startsAt > now });
    }
    return slots;
  }
}
