import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError, ValidationError } from '../shared/errors';

/** Перевіряє дані запиту схемою zod і повертає їх уже з правильними типами. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    throw new ValidationError(field ? `${field}: ${issue.message}` : issue.message);
  }
  return result.data;
}

/** Числовий параметр з URL, наприклад :id. */
export function idParam(req: Request, name = 'id'): number {
  const id = Number(req.params[name]);
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError(`Некоректний ідентифікатор ${name}`);
  return id;
}

/**
 * Єдиний формат відповіді з помилкою: { error: { code, message } }.
 * Express 5 сам передає сюди і синхронні, і асинхронні помилки обробників.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: { code: 'BAD_JSON', message: 'Некоректний JSON у тілі запиту' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Внутрішня помилка сервера' } });
}
