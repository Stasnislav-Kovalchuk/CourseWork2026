import type { AppointmentRepository, DoctorRepository, SpecializationRepository, UserRepository } from '../domain/repositories';
import type { Doctor, Specialization, WorkingHours } from '../domain/types';
import { AppError, DomainError, NotFoundError, ValidationError } from '../shared/errors';
import { addDays, nowLocal, timeToMinutes } from '../shared/time';
import { AuthService } from './AuthService';

export interface DoctorInput {
  fullName: string;
  email: string;
  password?: string;
  phone?: string | null;
  specializationId: number;
  bio?: string;
  experienceYears?: number;
  slotMinutes?: number;
  isActive?: boolean;
  workingHours?: WorkingHours[];
}

/** Графік нового лікаря за замовчуванням: Пн–Пт 09:00–17:00. */
export const DEFAULT_WORKING_HOURS: WorkingHours[] = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  startTime: '09:00',
  endTime: '17:00',
}));

/** Дії адміністратора з довідниками клініки: лікарі, їхній графік, спеціалізації. */
export class ClinicAdminService {
  constructor(
    private readonly users: UserRepository,
    private readonly doctors: DoctorRepository,
    private readonly specializations: SpecializationRepository,
    private readonly appointments: AppointmentRepository,
  ) {}

  createDoctor(input: DoctorInput): Doctor {
    if (this.users.findByEmail(input.email)) throw new AppError('Користувач з таким e-mail уже існує', 409, 'EMAIL_TAKEN');
    if (!input.password) throw new ValidationError('Для нового лікаря потрібно задати пароль');
    this.ensureSpecialization(input.specializationId);
    if (input.slotMinutes !== undefined) this.validateSlotMinutes(input.slotMinutes);
    // Графік перевіряємо до створення, щоб не лишити лікаря з некоректним розкладом.
    const hours = input.workingHours ?? DEFAULT_WORKING_HOURS;
    this.validateSchedule(hours);
    const doctor = this.doctors.create(
      {
        email: input.email,
        passwordHash: AuthService.hashPassword(input.password),
        role: 'DOCTOR',
        fullName: input.fullName.trim(),
        phone: input.phone ?? null,
      },
      {
        specializationId: input.specializationId,
        bio: input.bio ?? '',
        experienceYears: input.experienceYears ?? 0,
        slotMinutes: input.slotMinutes ?? 30,
        isActive: input.isActive ?? true,
      },
    );
    this.doctors.setWorkingHours(doctor.id, hours);
    return this.doctors.findById(doctor.id)!;
  }

  updateDoctor(id: number, input: Partial<DoctorInput>): Doctor {
    const doctor = this.doctors.findById(id);
    if (!doctor) throw new NotFoundError('Лікаря');
    if (input.specializationId) this.ensureSpecialization(input.specializationId);
    if (input.workingHours) this.validateSchedule(input.workingHours);
    if (input.slotMinutes !== undefined) this.validateSlotMinutes(input.slotMinutes);
    if (input.isActive === false && doctor.isActive) this.ensureNoUpcoming(id);
    this.doctors.update(id, {
      fullName: input.fullName,
      phone: input.phone,
      specializationId: input.specializationId,
      bio: input.bio,
      experienceYears: input.experienceYears,
      slotMinutes: input.slotMinutes,
      isActive: input.isActive,
    });
    if (input.password) this.users.update(doctor.userId, { passwordHash: AuthService.hashPassword(input.password) });
    if (input.workingHours) this.doctors.setWorkingHours(id, input.workingHours);
    return this.doctors.findById(id)!;
  }

  /**
   * Лікаря не видаляємо, а деактивуємо: його записи й історія прийомів
   * потрібні пацієнтам і звітам. Якщо в нього ще є майбутні прийоми,
   * спершу їх треба скасувати, щоб пацієнти отримали сповіщення.
   */
  deactivateDoctor(id: number): Doctor {
    return this.updateDoctor(id, { isActive: false });
  }

  /** Перевірка діє і для PATCH /deactivate, і для PUT з isActive: false — обійти її через форму редагування не можна. */
  private ensureNoUpcoming(doctorId: number): void {
    const now = nowLocal();
    const upcoming = this.appointments.findActiveForDoctor(doctorId, now, `${addDays(now.slice(0, 10), 3650)}T00:00`);
    if (upcoming.length > 0) {
      throw new DomainError(`Майбутніх записів у лікаря: ${upcoming.length}. Спершу скасуйте їх`);
    }
  }

  setSchedule(doctorId: number, hours: WorkingHours[]): WorkingHours[] {
    if (!this.doctors.findById(doctorId)) throw new NotFoundError('Лікаря');
    this.validateSchedule(hours);
    this.doctors.setWorkingHours(doctorId, hours);
    return this.doctors.getWorkingHours(doctorId);
  }

  createSpecialization(name: string, description = ''): Specialization {
    if (!name.trim()) throw new ValidationError('Назва спеціалізації не може бути порожньою');
    if (this.specializations.findAll().some((s) => s.name.toLowerCase() === name.trim().toLowerCase())) {
      throw new AppError('Така спеціалізація вже існує', 409, 'DUPLICATE');
    }
    return this.specializations.create(name, description);
  }

  updateSpecialization(id: number, name: string, description = ''): Specialization {
    if (!this.specializations.findById(id)) throw new NotFoundError('Спеціалізацію');
    this.specializations.update(id, name, description);
    return this.specializations.findById(id)!;
  }

  private validateSchedule(hours: WorkingHours[]): void {
    const seen = new Set<number>();
    for (const h of hours) {
      if (h.weekday < 0 || h.weekday > 6) throw new ValidationError('День тижня має бути від 0 (неділя) до 6 (субота)');
      if (seen.has(h.weekday)) throw new ValidationError('Кожен день тижня можна вказати лише один раз');
      seen.add(h.weekday);
      if (timeToMinutes(h.startTime) >= timeToMinutes(h.endTime)) {
        throw new ValidationError('Початок робочого дня має бути раніше за його кінець');
      }
    }
  }

  private validateSlotMinutes(minutes: number): void {
    if (!Number.isInteger(minutes) || minutes < 10 || minutes > 120) {
      throw new ValidationError('Тривалість прийому має бути від 10 до 120 хвилин');
    }
  }

  private ensureSpecialization(id: number): void {
    if (!this.specializations.findById(id)) throw new NotFoundError('Спеціалізацію');
  }
}
