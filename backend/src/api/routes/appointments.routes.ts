import { Router } from 'express';
import type { Container } from '../../container';
import { ValidationError } from '../../shared/errors';
import { actorOf, authenticate, requireRole } from '../auth.middleware';
import { idParam, parse } from '../http';
import { appointmentQuerySchema, bookSchema, cancelSchema, notesSchema, statusSchema } from '../schemas';

/**
 * /api/appointments — записи на прийом.
 * Маршрути лише розбирають HTTP-запит, а всю роботу виконує BookingFacade.
 */
export function appointmentRoutes(c: Container): Router {
  const router = Router();
  const { booking, auth } = c.services;
  const { appointments, patients, doctors } = c.repositories;

  router.use(authenticate(auth));

  /** Список: пацієнт бачить свої записи, лікар — записи до себе, адміністратор — усі. */
  router.get('/', (req, res) => {
    const actor = actorOf(req);
    const filter = parse(appointmentQuerySchema, req.query);
    if (actor.role === 'PATIENT') filter.patientId = patients.findByUserId(actor.userId)?.id ?? -1;
    if (actor.role === 'DOCTOR') filter.doctorId = doctors.findByUserId(actor.userId)?.id ?? -1;
    res.json(appointments.findViews(filter));
  });

  router.get('/:id', (req, res) => {
    res.json(booking.getForActor(idParam(req), actorOf(req)));
  });

  /** Записатися: пацієнт записує себе, адміністратор — вказаного пацієнта. */
  router.post('/', requireRole('PATIENT', 'ADMIN'), async (req, res) => {
    const actor = actorOf(req);
    const body = parse(bookSchema, req.body);
    const patientId = actor.role === 'PATIENT' ? patients.findByUserId(actor.userId)?.id : body.patientId;
    if (!patientId) throw new ValidationError('Не вказано пацієнта');
    const created = await booking.book({ ...body, patientId }, actor);
    res.status(201).json(created);
  });

  router.patch('/:id/cancel', async (req, res) => {
    const { reason } = parse(cancelSchema, req.body ?? {});
    res.json(await booking.cancel(idParam(req), actorOf(req), reason));
  });

  router.patch('/:id/status', requireRole('DOCTOR', 'ADMIN'), async (req, res) => {
    const { action } = parse(statusSchema, req.body);
    res.json(await booking.changeStatus(idParam(req), action, actorOf(req)));
  });

  router.patch('/:id/notes', requireRole('DOCTOR', 'ADMIN'), (req, res) => {
    const { notes } = parse(notesSchema, req.body);
    res.json(booking.updateNotes(idParam(req), notes, actorOf(req)));
  });

  return router;
}
