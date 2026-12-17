/**
 * Наповнення БД демонстраційними даними.
 *  - `npm run seed` (CLI): видаляє поточну БД і створює її заново;
 *  - seedDemoData(): викликається сервером при SEED_IF_EMPTY=true, якщо база порожня (перший деплой).
 * Генератор випадкових чисел має фіксоване зерно, тому дані однакові при кожному запуску
 * (дати рахуються від сьогодні).
 */
import fs from 'fs';
import { config } from '../../config';
import { createContainer } from '../../container';
import type { WorkingHours } from '../../domain/types';
import { AuthService } from '../../services/AuthService';
import { addDays, addMinutes, minutesToTime, nowLocal, timeToMinutes, toDateString, weekdayOf } from '../../shared/time';
import { Database } from './Database';

// ---------- генератор псевдовипадкових чисел з фіксованим зерном (mulberry32) ----------
let seed = 20261201;
const random = (): number => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
const chance = (p: number): boolean => random() < p;

const SURNAMES = [
  'Шевченко', 'Коваленко', 'Бондаренко', 'Ткаченко', 'Кравченко', 'Олійник', 'Мельник', 'Поліщук', 'Ковальчук',
  'Савчук', 'Лисенко', 'Марченко', 'Руденко', 'Петренко', 'Гончаренко', 'Литвиненко', 'Мороз', 'Федорук',
  'Гнатюк', 'Дячук', 'Остапчук', 'Клименко', 'Павленко', 'Сидоренко', 'Захарченко', 'Романюк', 'Яковенко',
];
const MALE = ['Іван', 'Андрій', 'Олександр', 'Дмитро', 'Максим', 'Тарас', 'Богдан', 'Юрій', 'Василь', 'Остап', 'Роман', 'Назар'];
const FEMALE = ['Олена', 'Марія', 'Ірина', 'Наталія', 'Оксана', 'Софія', 'Анна', 'Христина', 'Юлія', 'Катерина', 'Леся', 'Дарина'];
const FATHERS: [string, string][] = [
  ['Іванович', 'Іванівна'], ['Петрович', 'Петрівна'], ['Миколайович', 'Миколаївна'], ['Васильович', 'Василівна'],
  ['Степанович', 'Степанівна'], ['Олегович', 'Олегівна'], ['Романович', 'Романівна'], ['Богданович', 'Богданівна'],
];
const REASONS = [
  'Профілактичний огляд', 'Головний біль', 'Підвищений тиск', 'Біль у спині', 'Консультація за результатами аналізів',
  'Повторний прийом', 'Висип на шкірі', 'Погіршення зору', 'Кашель і температура', 'Довідка для роботи', '',
];

const randomName = (): string => {
  const male = chance(0.5);
  const father = pick(FATHERS);
  return `${pick(SURNAMES)} ${male ? pick(MALE) : pick(FEMALE)} ${male ? father[0] : father[1]}`;
};
const randomPhone = (): string =>
  `+380${pick(['50', '63', '66', '67', '68', '73', '93', '96', '97', '98'])}${String(Math.floor(random() * 1e7)).padStart(7, '0')}`;

/** Створює демо-дані в поточній (порожній) базі. */
export async function seedDemoData(): Promise<void> {
  seed = 20261201;
  const db = Database.getInstance();
  const c = createContainer(db);
  const { users, patients, doctors, specializations } = c.repositories;
  const today = toDateString(new Date());

  // ---------- адміністратор ----------
  users.create({
    email: 'admin@medbook.ua',
    passwordHash: AuthService.hashPassword('admin123'),
    role: 'ADMIN',
    fullName: 'Адміністратор клініки',
    phone: '+380671112233',
    createdAt: `${addDays(today, -250)}T09:00`,
  });

  // ---------- спеціалізації ----------
  const specs = [
    ['Терапевт', 'Первинна діагностика, лікування загальних захворювань, направлення до вузьких спеціалістів.'],
    ['Кардіолог', 'Діагностика та лікування захворювань серця і судин, ЕКГ, контроль тиску.'],
    ['Невролог', 'Головний біль, порушення сну, захворювання нервової системи.'],
    ['Педіатр', 'Спостереження за здоров’ям дітей від народження до 18 років.'],
    ['Дерматолог', 'Захворювання шкіри, волосся та нігтів, дерматоскопія.'],
    ['Офтальмолог', 'Перевірка зору, підбір окулярів, діагностика захворювань очей.'],
    ['Отоларинголог', 'Захворювання вуха, горла та носа.'],
    ['Ендокринолог', 'Щитоподібна залоза, діабет, гормональні порушення.'],
  ].map(([name, description]) => specializations.create(name, description));
  const specId = (name: string) => specs.find((s) => s.name === name)!.id;

  // ---------- лікарі ----------
  const weekdays = (days: number[], start: string, end: string): WorkingHours[] =>
    days.map((weekday) => ({ weekday, startTime: start, endTime: end }));
  const doctorSeeds = [
    { name: 'Коваленко Олена Петрівна', email: 'doctor@medbook.ua', spec: 'Терапевт', exp: 14, slot: 30,
      hours: weekdays([1, 2, 3, 4, 5], '09:00', '17:00'), bio: 'Лікар вищої категорії. Профілактика та лікування захворювань дихальної і серцево-судинної систем.' },
    { name: 'Бондаренко Андрій Іванович', email: 'bondarenko@medbook.ua', spec: 'Терапевт', exp: 7, slot: 20,
      hours: [...weekdays([1, 3, 5], '12:00', '19:00'), ...weekdays([6], '09:00', '13:00')], bio: 'Сімейний лікар, ведення пацієнтів з хронічними захворюваннями.' },
    { name: 'Шевченко Ірина Миколаївна', email: 'shevchenko@medbook.ua', spec: 'Кардіолог', exp: 18, slot: 30,
      hours: weekdays([1, 2, 4], '08:00', '15:00'), bio: 'Кандидат медичних наук. ЕКГ, холтерівське моніторування, артеріальна гіпертензія.' },
    { name: 'Мельник Тарас Олегович', email: 'melnyk@medbook.ua', spec: 'Невролог', exp: 11, slot: 30,
      hours: weekdays([2, 3, 4, 5], '10:00', '18:00'), bio: 'Лікування мігрені, болю в спині, порушень сну.' },
    { name: 'Ткаченко Софія Романівна', email: 'tkachenko@medbook.ua', spec: 'Педіатр', exp: 9, slot: 20,
      hours: weekdays([1, 2, 3, 4, 5], '08:00', '14:00'), bio: 'Спостереження за дітьми з народження, вакцинація, профогляди.' },
    { name: 'Олійник Дмитро Васильович', email: 'oliinyk@medbook.ua', spec: 'Дерматолог', exp: 6, slot: 30,
      hours: weekdays([1, 3, 5], '09:00', '16:00'), bio: 'Дерматоскопія новоутворень, лікування акне та дерматитів.' },
    { name: 'Кравченко Наталія Степанівна', email: 'kravchenko@medbook.ua', spec: 'Офтальмолог', exp: 21, slot: 30,
      hours: weekdays([2, 4], '09:00', '17:00'), bio: 'Комп’ютерна діагностика зору, підбір окулярів та контактних лінз.' },
    { name: 'Поліщук Юрій Богданович', email: 'polishchuk@medbook.ua', spec: 'Отоларинголог', exp: 12, slot: 20,
      hours: weekdays([1, 2, 3, 4, 5], '13:00', '19:00'), bio: 'Захворювання вуха, горла, носа; ендоскопічна діагностика.' },
    { name: 'Савчук Оксана Іванівна', email: 'savchuk@medbook.ua', spec: 'Ендокринолог', exp: 15, slot: 30,
      hours: weekdays([1, 3, 4], '09:00', '15:00'), bio: 'Захворювання щитоподібної залози, цукровий діабет.' },
    { name: 'Гончаренко Максим Петрович', email: 'honcharenko@medbook.ua', spec: 'Кардіолог', exp: 5, slot: 30,
      hours: [...weekdays([3, 5], '12:00', '18:00'), ...weekdays([6], '10:00', '14:00')], bio: 'Профілактична кардіологія, спортивна медицина.' },
  ];
  const doctorList = doctorSeeds.map((d) => {
    const doctor = doctors.create(
      {
        email: d.email,
        passwordHash: AuthService.hashPassword('doctor123'),
        role: 'DOCTOR',
        fullName: d.name,
        phone: randomPhone(),
        createdAt: `${addDays(today, -240)}T09:00`,
      },
      { specializationId: specId(d.spec), bio: d.bio, experienceYears: d.exp, slotMinutes: d.slot, isActive: true },
    );
    doctors.setWorkingHours(doctor.id, d.hours);
    return { ...doctor, hours: d.hours };
  });

  // ---------- пацієнти (база зростає з часом) ----------
  const patientList: { id: number; createdAt: string }[] = [];
  const demo = patients.create(
    {
      email: 'patient@medbook.ua',
      passwordHash: AuthService.hashPassword('patient123'),
      role: 'PATIENT',
      fullName: 'Петренко Іван Андрійович',
      phone: '+380671234567',
      createdAt: `${addDays(today, -200)}T10:15`,
    },
    '1995-04-12',
    'BOTH',
  );
  patientList.push({ id: demo.id, createdAt: `${addDays(today, -200)}T10:15` });

  const patientHash = AuthService.hashPassword('patient123');
  for (let i = 1; i <= 150; i++) {
    // квадратний корінь зміщує дати реєстрації ближче до сьогодні → видимий ріст
    const daysAgo = Math.floor(240 * (1 - Math.sqrt(random())));
    const createdAt = `${addDays(today, -daysAgo)}T${minutesToTime(8 * 60 + Math.floor(random() * 12 * 60))}`;
    const birthYear = 1950 + Math.floor(random() * 65);
    const p = patients.create(
      {
        email: `patient${i}@example.com`,
        passwordHash: patientHash,
        role: 'PATIENT',
        fullName: randomName(),
        phone: randomPhone(),
        createdAt,
      },
      `${birthYear}-${String(1 + Math.floor(random() * 12)).padStart(2, '0')}-${String(1 + Math.floor(random() * 28)).padStart(2, '0')}`,
      pick(['EMAIL', 'EMAIL', 'SMS', 'BOTH'] as const),
    );
    patientList.push({ id: p.id, createdAt });
  }

  // ---------- записи на прийом: 120 днів історії + 21 день наперед ----------
  const insert = db.connection.prepare(
    `INSERT INTO appointments (patient_id, doctor_id, starts_at, ends_at, status, reason, doctor_notes, cancel_reason,
                               reminder_sent, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  // Зайнятість пацієнта: інтервали прийомів і пари «день|лікар», щоб не створити записи,
  // які BookingFacade не дозволив би (перетин у часі або двічі до одного лікаря за день).
  const busy = new Map<number, { intervals: [string, string][]; doctorDays: Set<string> }>();
  const now = nowLocal();
  let total = 0;

  db.transaction(() => {
    for (let offset = -120; offset <= 21; offset++) {
      const day = addDays(today, offset);
      const weekday = weekdayOf(`${day}T00:00`);
      for (const doctor of doctorList) {
        const hours = doctor.hours.find((h) => h.weekday === weekday);
        if (!hours) continue;
        // завантаженість зростає з часом і відрізняється між лікарями
        const base = offset < 0 ? 0.45 + 0.25 * (1 + offset / 120) : Math.max(0.12, 0.6 - offset * 0.03);
        const load = Math.min(0.95, base * (0.75 + (doctor.id % 4) * 0.12));
        for (let m = timeToMinutes(hours.startTime); m + doctor.slotMinutes <= timeToMinutes(hours.endTime); m += doctor.slotMinutes) {
          if (!chance(load)) continue;
          const startsAt = `${day}T${minutesToTime(m)}`;
          const candidates = patientList.filter((p) => p.createdAt.slice(0, 10) < day);
          if (candidates.length === 0) continue;
          const patient = pick(candidates);
          const endsAt = addMinutes(startsAt, doctor.slotMinutes);
          const taken = busy.get(patient.id) ?? { intervals: [], doctorDays: new Set<string>() };
          if (taken.doctorDays.has(`${day}|${doctor.id}`)) continue;
          if (taken.intervals.some(([s, e]) => s < endsAt && startsAt < e)) continue;
          taken.intervals.push([startsAt, endsAt]);
          taken.doctorDays.add(`${day}|${doctor.id}`);
          busy.set(patient.id, taken);

          let status: string;
          let notes = '';
          let cancelReason = '';
          if (endsAt <= now) {
            const r = random();
            status = r < 0.8 ? 'COMPLETED' : r < 0.88 ? 'NO_SHOW' : 'CANCELLED';
            if (status === 'COMPLETED') notes = pick(['Стан задовільний.', 'Призначено аналізи.', 'Рекомендовано повторний огляд через місяць.', 'Призначено лікування.']);
          } else if (startsAt.slice(0, 10) === today) {
            status = chance(0.9) ? 'CONFIRMED' : 'CANCELLED';
          } else {
            const r = random();
            status = r < 0.5 ? 'SCHEDULED' : r < 0.9 ? 'CONFIRMED' : 'CANCELLED';
          }
          if (status === 'CANCELLED') cancelReason = pick(['Скасовано пацієнтом', 'Змінилися плани', 'Лікар на конференції']);
          const createdAt = `${addDays(day, -1 - Math.floor(random() * 10))}T${minutesToTime(8 * 60 + Math.floor(random() * 600))}`;
          const created = createdAt < patient.createdAt ? patient.createdAt : createdAt;
          insert.run(patient.id, doctor.id, startsAt, endsAt, status, pick(REASONS), notes, cancelReason,
            endsAt <= now ? 1 : 0, created, created);
          total += 1;
        }
      }
    }
  });

  // ---------- демонстрація повного конвеєра: запис через фасад + нагадування ----------
  const actor = { userId: demo.userId, role: 'PATIENT' as const };
  let booked = 0;
  for (let offset = 2; offset <= 14 && booked < 2; offset++) {
    const doctor = doctorList[booked === 0 ? 0 : 2];
    const date = addDays(today, offset);
    const slot = c.services.booking.getAvailableSlots(doctor.id, date).find((s) => s.available);
    if (!slot) continue;
    try {
      await c.services.booking.book({ patientId: demo.id, doctorId: doctor.id, startsAt: slot.startsAt, reason: 'Плановий огляд' }, actor);
      booked += 1;
    } catch {
      /* слот не підходить за правилами — пробуємо наступний день */
    }
  }
  const reminders = await c.services.reminders.runOnce();

  console.log(`Демо-дані створено:
  specializations: ${specs.length}
  doctors:         ${doctorList.length}
  patients:        ${patientList.length}
  appointments:    ${total + booked}
  reminders sent:  ${reminders}

Демо-акаунти:
  admin@medbook.ua   / admin123
  doctor@medbook.ua  / doctor123
  patient@medbook.ua / patient123`);
}

/** Видаляє файл БД разом із WAL-файлами, щоб seed створив базу з нуля. */
function removeDatabaseFiles(): void {
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(config.dbFile + suffix)) fs.rmSync(config.dbFile + suffix);
  }
}

// Запуск як скрипт: npm run seed (tsx) або node dist/infrastructure/database/seed.js
if (require.main === module) {
  removeDatabaseFiles();
  seedDemoData().then(
    () => process.exit(0),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
