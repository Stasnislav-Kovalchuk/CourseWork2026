import { z } from 'zod';

/** Схеми перевірки вхідних даних REST API (бібліотека zod). */

const dateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'очікується формат YYYY-MM-DDTHH:mm');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'очікується формат YYYY-MM-DD');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'очікується формат HH:mm');
const phone = z.string().trim().regex(/^\+?[\d\s()-]{10,20}$/, 'некоректний номер телефону');
const email = z.email('некоректний e-mail');
const password = z.string().min(6, 'пароль має містити щонайменше 6 символів');
const notifyPreference = z.enum(['EMAIL', 'SMS', 'BOTH']);

export const registerSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(3, 'вкажіть ПІБ'),
  phone,
  birthDate: date,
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
