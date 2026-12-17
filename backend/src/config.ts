import path from 'path';

// Змінні з файлу .env (якщо він є). Готові значення з оточення не перезаписуються.
try {
  process.loadEnvFile();
} catch {
  // .env немає — працюємо зі значеннями за замовчуванням
}

// Час прийомів зберігається як локальний ('YYYY-MM-DDTHH:mm'), тому сервер має жити в часовому поясі клініки.
// Хмарні сервери (Railway тощо) працюють в UTC, тож за замовчуванням ставимо Київ.
process.env.TZ ??= 'Europe/Kyiv';

/** Налаштування застосунку: беруться зі змінних середовища або мають значення за замовчуванням. */
export const config = {
  port: Number(process.env.PORT ?? 4000),
  /** Секрет для підпису JWT. У продакшені обов'язково задати через змінну середовища. */
  jwtSecret: process.env.JWT_SECRET ?? 'medbook-dev-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  dbFile: process.env.DB_FILE ?? path.resolve(__dirname, '../data/medbook.db'),
  /** На скільки днів наперед можна записатися. */
  maxBookingDaysAhead: Number(process.env.MAX_BOOKING_DAYS_AHEAD ?? 60),
  /** Скільки активних записів пацієнт може мати на один день. */
  maxAppointmentsPerDay: Number(process.env.MAX_APPOINTMENTS_PER_DAY ?? 3),
  /** За скільки годин до прийому надсилати нагадування. */
  reminderHoursBefore: Number(process.env.REMINDER_HOURS_BEFORE ?? 24),
  /** Як часто перевіряти, чи є нагадування до відправлення (мс). */
  reminderIntervalMs: Number(process.env.REMINDER_INTERVAL_MS ?? 60_000),
  /** SMTP для e-mail. Якщо SMTP_HOST не задано, листи формуються, але не відправляються. */
  smtp: process.env.SMTP_HOST
    ? {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT ?? 587),
        user: process.env.SMTP_USER ?? '',
        pass: process.env.SMTP_PASS ?? '',
      }
    : null,
  mailFrom: process.env.MAIL_FROM ?? 'MedBook <no-reply@medbook.local>',
  /** Звідки дозволені запити з браузера (CORS): список через кому. Без значення — з будь-якого домену. */
  corsOrigins: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()) : null,
  /** Створити демо-дані при старті, якщо база порожня (зручно для першого деплою). */
  seedIfEmpty: process.env.SEED_IF_EMPTY === 'true',
};
