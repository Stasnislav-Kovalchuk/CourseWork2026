import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../domain/types';
import type { AuthService } from '../services/AuthService';
import type { Actor } from '../services/booking/BookingFacade';
import { ForbiddenError, UnauthorizedError } from '../shared/errors';

declare module 'express-serve-static-core' {
  interface Request {
    /** Користувач, який виконує запит (заповнює authenticate). */
    actor?: Actor;
  }
}

/** Перевіряє токен із заголовка «Authorization: Bearer <token>» і кладе користувача в req.actor. */
export const authenticate =
  (auth: AuthService) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return next(new UnauthorizedError());
    const payload = auth.verify(header.slice('Bearer '.length));
    req.actor = { userId: payload.sub, role: payload.role };
    next();
  };

/** Пускає далі лише користувачів із переліченими ролями. */
export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.actor) return next(new UnauthorizedError());
    if (!roles.includes(req.actor.role)) return next(new ForbiddenError());
    next();
  };

export function actorOf(req: Request): Actor {
  if (!req.actor) throw new UnauthorizedError();
  return req.actor;
}
