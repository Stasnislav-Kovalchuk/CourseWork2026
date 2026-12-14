import path from 'path';

/** Налаштування застосунку: беруться зі змінних середовища або мають значення за замовчуванням. */
export const config = {
  port: Number(process.env.PORT ?? 4000),
  dbFile: process.env.DB_FILE ?? path.resolve(__dirname, '../data/medbook.db'),
  /** На скільки днів наперед можна записатися. */
  maxBookingDaysAhead: Number(process.env.MAX_BOOKING_DAYS_AHEAD ?? 60),
  /** Скільки активних записів пацієнт може мати на один день. */
  maxAppointmentsPerDay: Number(process.env.MAX_APPOINTMENTS_PER_DAY ?? 3),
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
};
