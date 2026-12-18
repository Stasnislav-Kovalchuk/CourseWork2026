import { z } from 'zod';
import { toDateString } from '../shared/time';

/** Схеми перевірки вхідних даних REST API (бібліотека zod). */

const dateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'очікується формат YYYY-MM-DDTHH:mm');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'очікується формат YYYY-MM-DD');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'очікується формат HH:mm');
const phone = z.string().trim().regex(/^\+?[\d\s()-]{10,20}$/, 'некоректний номер телефону');
const email = z.email('некоректний e-mail');
const password = z.string().min(6, 'пароль має містити щонайменше 6 символів');
/** Дата народження: існуюча календарна дата, не раніше 1900 року і не в майбутньому. */
const birthDate = date.refine((value) => {
  const [y, m, d] = value.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  const exists = parsed.getFullYear() === y && parsed.getMonth() === m - 1 && parsed.getDate() === d;
  return exists && value >= '1900-01-01' && value <= toDateString(new Date());
}, 'некоректна дата народження');
const notifyPreference = z.enum(['EMAIL', 'SMS', 'BOTH']);

export const registerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(3, 'вкажіть ПІБ'),
  phone,
  birthDate,
  notifyPreference: notifyPreference.optional(),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, 'вкажіть ПІБ').optional(),
  phone: phone.optional(),
  birthDate: birthDate.optional(),
  notifyPreference: notifyPreference.optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'вкажіть e-mail'),
  password: z.string().min(1, 'вкажіть пароль'),
});

export const doctorsQuerySchema = z.object({
  specializationId: z.coerce.number().int().positive().optional(),
  search: z.string().optional(),
});

export const slotsQuerySchema = z.object({ date });

export const bookSchema = z.object({
  doctorId: z.coerce.number().int().positive(),
  startsAt: dateTime,
  reason: z.string().max(500).optional(),
  /** Лише для адміністратора, який записує пацієнта сам. */
  patientId: z.coerce.number().int().positive().optional(),
});

export const cancelSchema = z.object({ reason: z.string().max(300).optional() });
export const statusSchema = z.object({ action: z.enum(['confirm', 'complete', 'no-show']) });
export const notesSchema = z.object({ notes: z.string().max(2000) });

export const appointmentQuerySchema = z.object({
  status: z.enum(['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  doctorId: z.coerce.number().int().positive().optional(),
  patientId: z.coerce.number().int().positive().optional(),
});

export const specializationSchema = z.object({
  name: z.string().trim().min(2, 'вкажіть назву'),
  description: z.string().trim().max(500).default(''),
});

export const workingHoursSchema = z
  .array(z.object({ weekday: z.number().int().min(0).max(6), startTime: time, endTime: time }))
  .max(7);

export const doctorCreateSchema = z.object({
  fullName: z.string().trim().min(3, 'вкажіть ПІБ'),
  email,
  password,
  phone: phone.nullable().optional(),
  specializationId: z.coerce.number().int().positive(),
  bio: z.string().max(1000).optional(),
  experienceYears: z.coerce.number().int().min(0).max(70).optional(),
  slotMinutes: z.coerce.number().int().min(10).max(120).optional(),
  isActive: z.boolean().optional(),
  workingHours: workingHoursSchema.optional(),
});

/** При редагуванні e-mail не змінюється, а порожній пароль означає «не змінювати». */
export const doctorUpdateSchema = doctorCreateSchema
  .omit({ email: true, password: true })
  .partial()
  .extend({ password: password.optional().or(z.literal('').transform(() => undefined)) });

export const reportQuerySchema = z.object({
  from: date.optional(),
  to: date.optional(),
  groupBy: z.enum(['day', 'month', 'doctor']).optional(),
  format: z.enum(['json', 'csv']).optional(),
});
