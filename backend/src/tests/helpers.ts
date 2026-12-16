import { createContainer, type Container } from '../container';
import { Database } from '../infrastructure/database/Database';
import { addDays, toDateString, weekdayOf } from '../shared/time';

/** Новий контейнер на чистій БД у пам'яті: тести не залежать один від одного. */
export function freshContainer(): Container {
  return createContainer(Database.resetInstance(':memory:'));
}

/** Перший робочий день (Пн–Пт) починаючи з завтра. */
export function nextWeekday(): string {
  let day = addDays(toDateString(new Date()), 1);
  while ([0, 6].includes(weekdayOf(`${day}T00:00`))) day = addDays(day, 1);
  return day;
}

/** Спеціалізація, лікар (Пн–Пт 09:00–17:00, прийом 30 хв) і два пацієнти. */
export async function seedBasic(c: Container) {
  const { clinicAdmin, auth } = c.services;
  const spec = clinicAdmin.createSpecialization('Терапевт');
  const doctor = clinicAdmin.createDoctor({
    fullName: 'Коваленко Олена',
    email: 'doctor@test.ua',
    password: 'doctor123',
    specializationId: spec.id,
  });
  const p1 = await auth.registerPatient({
    email: 'p1@test.ua',
    password: 'secret1',
    fullName: 'Перший Пацієнт',
    phone: '+380671111111',
    birthDate: '1990-01-01',
  });
  const p2 = await auth.registerPatient({
    email: 'p2@test.ua',
    password: 'secret1',
    fullName: 'Другий Пацієнт',
    phone: '+380672222222',
    birthDate: '1991-01-01',
  });
  return { spec, doctor, p1: p1.user, p2: p2.user };
}
