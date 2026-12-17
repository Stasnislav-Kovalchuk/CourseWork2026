import { Router } from 'express';
import type { Container } from '../../container';
import { NotFoundError } from '../../shared/errors';
import { idParam, parse } from '../http';
import { doctorsQuerySchema, slotsQuerySchema } from '../schemas';

/** Публічний каталог без входу: спеціалізації, лікарі, вільні слоти. */
export function catalogRoutes(c: Container): Router {
  const router = Router();
  const { doctors, specializations } = c.repositories;

  router.get('/specializations', (_req, res) => {
    res.json(specializations.findAll());
  });

  router.get('/doctors', (req, res) => {
    res.json(doctors.findAll(parse(doctorsQuerySchema, req.query)));
  });

  router.get('/doctors/:id', (req, res) => {
    const doctor = doctors.findById(idParam(req));
    if (!doctor || !doctor.isActive) throw new NotFoundError('Лікаря');
    res.json(doctor);
  });

  router.get('/doctors/:id/slots', (req, res) => {
    const { date } = parse(slotsQuerySchema, req.query);
    res.json(c.services.booking.getAvailableSlots(idParam(req), date));
  });

  return router;
}
