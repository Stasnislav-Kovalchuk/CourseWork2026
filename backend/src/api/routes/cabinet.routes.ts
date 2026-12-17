import { Router, type Request } from 'express';
import type { Container } from '../../container';
import { ForbiddenError, NotFoundError } from '../../shared/errors';
import { nowLocal } from '../../shared/time';
import { actorOf, authenticate, requireRole } from '../auth.middleware';
import { idParam, parse } from '../http';
import { profileSchema } from '../schemas';

/** /api/me — особисті кабінети: профіль і сповіщення пацієнта, кабінет лікаря. */
export function cabinetRoutes(c: Container): Router {
  const router = Router();
  const { auth } = c.services;
  const { patients, doctors, appointments, notifications } = c.repositories;

  const currentPatient = (req: Request) => {
    const patient = patients.findByUserId(actorOf(req).userId);
    if (!patient) throw new NotFoundError('Профіль пацієнта');
    return patient;
  };
  const currentDoctor = (req: Request) => {
    const doctor = doctors.findByUserId(actorOf(req).userId);
    if (!doctor) throw new NotFoundError('Профіль лікаря');
    return doctor;
  };

  router.use(authenticate(auth));

  // Пацієнт
  router.get('/profile', requireRole('PATIENT'), (req, res) => {
    res.json(currentPatient(req));
  });

  router.put('/profile', requireRole('PATIENT'), (req, res) => {
    const patient = currentPatient(req);
    patients.update(patient.id, parse(profileSchema, req.body));
    res.json(patients.findById(patient.id));
  });

  /** Історія сповіщень поточного користувача (будь-якої ролі). */
  router.get('/notifications', (req, res) => {
    res.json(notifications.findByUser(actorOf(req).userId));
  });

  // Лікар
  router.get('/doctor', requireRole('DOCTOR'), (req, res) => {
    res.json(currentDoctor(req));
  });

  /**
   * Історія прийомів пацієнта для лікаря. Доступна лише лікарю, до якого
   * цей пацієнт записувався: чужі медичні дані іншим лікарям не показуємо.
   */
  router.get('/doctor/patients/:patientId/history', requireRole('DOCTOR'), (req, res) => {
    const doctor = currentDoctor(req);
    const patient = patients.findById(idParam(req, 'patientId'));
    if (!patient) throw new NotFoundError('Пацієнта');
    const isOwnPatient = appointments.findViews({ patientId: patient.id, doctorId: doctor.id }).length > 0;
    if (!isOwnPatient) throw new ForbiddenError('Цей пацієнт не записувався до вас');
    res.json({ patient, appointments: appointments.findViews({ patientId: patient.id, to: nowLocal() }) });
  });

  return router;
}
