import { Router } from 'express';
import type { Container } from '../../container';
import { actorOf, authenticate } from '../auth.middleware';
import { parse } from '../http';
import { loginSchema, registerSchema } from '../schemas';

/** /api/auth — реєстрація пацієнта, вхід, поточний користувач. */
export function authRoutes(c: Container): Router {
  const router = Router();
  const { auth } = c.services;

  router.post('/register', async (req, res) => {
    const result = await auth.registerPatient(parse(registerSchema, req.body));
    res.status(201).json(result);
  });

  router.post('/login', (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    res.json(auth.login(email, password));
  });

  router.get('/me', authenticate(auth), (req, res) => {
    res.json(auth.me(actorOf(req).userId));
  });

  return router;
}
