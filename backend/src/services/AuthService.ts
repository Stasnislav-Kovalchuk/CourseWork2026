import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import type { EventBus } from '../domain/events/EventBus';
import type { DoctorRepository, PatientRepository, UserRepository } from '../domain/repositories';
import type { NotifyPreference, Role, User } from '../domain/types';
import { AppError, UnauthorizedError } from '../shared/errors';
import { nowLocal } from '../shared/time';

/** Що зберігається всередині JWT-токена. */
export interface TokenPayload {
  sub: number; // id користувача
  role: Role;
}

export interface RegisterPatientInput {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  birthDate: string;
  notifyPreference?: NotifyPreference;
}

/** Дані користувача, які можна віддавати клієнту (без хешу пароля). */
export interface PublicUser {
  id: number;
  email: string;
  role: Role;
  fullName: string;
  phone: string | null;
  patientId?: number;
  doctorId?: number;
}

/**
 * Реєстрація пацієнтів, вхід і перевірка токенів.
 * Паролі зберігаються лише як bcrypt-хеш; після входу клієнт отримує JWT,
 * який надсилає з кожним запитом у заголовку Authorization.
 */
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly patients: PatientRepository,
    private readonly doctors: DoctorRepository,
    private readonly events: EventBus,
  ) {}

  static hashPassword(password: string): string {
    return bcrypt.hashSync(password, 10);
  }

  async registerPatient(input: RegisterPatientInput): Promise<{ token: string; user: PublicUser }> {
    if (this.users.findByEmail(input.email)) {
      throw new AppError('Користувач з таким e-mail уже існує', 409, 'EMAIL_TAKEN');
    }
    const patient = this.patients.create(
      {
        email: input.email,
        passwordHash: AuthService.hashPassword(input.password),
        role: 'PATIENT',
        fullName: input.fullName.trim(),
        phone: input.phone.trim(),
      },
      input.birthDate,
      input.notifyPreference ?? 'EMAIL',
    );
    await this.events.publish({
      type: 'PATIENT_REGISTERED',
      entityId: patient.id,
      actorUserId: patient.userId,
      occurredAt: nowLocal(),
    });
    const user = this.users.findById(patient.userId)!;
    return { token: this.sign(user), user: this.toPublic(user) };
  }

  login(email: string, password: string): { token: string; user: PublicUser } {
    const user = this.users.findByEmail(email);
    // Одне й те саме повідомлення для «немає такого e-mail» і «неправильний пароль»,
    // щоб не підказувати, які адреси зареєстровані.
    if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
      throw new UnauthorizedError('Невірний e-mail або пароль');
    }
    return { token: this.sign(user), user: this.toPublic(user) };
  }

  verify(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as { sub: string; role: Role };
      return { sub: Number(decoded.sub), role: decoded.role };
    } catch {
      throw new UnauthorizedError('Сесія недійсна або завершилася. Увійдіть знову');
    }
  }

  me(userId: number): PublicUser {
    const user = this.users.findById(userId);
    if (!user) throw new UnauthorizedError();
    return this.toPublic(user);
  }

  private sign(user: User): string {
    return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    });
  }

  private toPublic(user: User): PublicUser {
    const result: PublicUser = { id: user.id, email: user.email, role: user.role, fullName: user.fullName, phone: user.phone };
    if (user.role === 'PATIENT') result.patientId = this.patients.findByUserId(user.id)?.id;
    if (user.role === 'DOCTOR') result.doctorId = this.doctors.findByUserId(user.id)?.id;
    return result;
  }
}
