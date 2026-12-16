import { Router } from 'express';
import type { Container } from '../../container';
import type { ReportResult } from '../../services/reports/AbstractReport';
import { NotFoundError } from '../../shared/errors';
import { authenticate, requireRole } from '../auth.middleware';
import { idParam, parse } from '../http';
import {
  doctorCreateSchema,
  doctorUpdateSchema,
  profileSchema,
  reportQuerySchema,
  specializationSchema,
  workingHoursSchema,
} from '../schemas';

/** Звіт у CSV (роздільник «;» і BOM, щоб Excel правильно відкрив кирилицю). */
function toCsv(report: ReportResult): string {
  const header = report.columns.map((col) => col.label).join(';');
  const lines = report.rows.map((row) => report.columns.map((col) => String(row[col.key] ?? '')).join(';'));
  return '\uFEFF' + [header, ...lines].join('\n');
}

/** /api/admin — кабінет адміністратора: довідники, лікарі, пацієнти, сповіщення, журнал, звіти. */
export function adminRoutes(c: Container): Router {
  const router = Router();
  const { auth, clinicAdmin, reminders, reports, dashboard } = c.services;
  const { doctors, patients, notifications, audit } = c.repositories;

  router.use(authenticate(auth), requireRole('ADMIN'));

  router.get('/stats', (_req, res) => {
    res.json(dashboard.getStats());
  });

  // Спеціалізації
  router.post('/specializations', (req, res) => {
    const body = parse(specializationSchema, req.body);
    res.status(201).json(clinicAdmin.createSpecialization(body.name, body.description));
  });

  router.put('/specializations/:id', (req, res) => {
    const body = parse(specializationSchema, req.body);
    res.json(clinicAdmin.updateSpecialization(idParam(req), body.name, body.description));
  });

  // Лікарі та графік
  router.get('/doctors', (_req, res) => {
    const all = doctors.findAll({ includeInactive: true });
    res.json(all.map((d) => ({ ...d, workingHours: doctors.getWorkingHours(d.id) })));
  });

  router.post('/doctors', (req, res) => {
    res.status(201).json(clinicAdmin.createDoctor(parse(doctorCreateSchema, req.body)));
  });

  router.put('/doctors/:id', (req, res) => {
    res.json(clinicAdmin.updateDoctor(idParam(req), parse(doctorUpdateSchema, req.body)));
  });

  /** Деактивація замість видалення: історія прийомів лікаря зберігається. */
  router.patch('/doctors/:id/deactivate', (req, res) => {
    res.json(clinicAdmin.deactivateDoctor(idParam(req)));
  });

  router.put('/doctors/:id/schedule', (req, res) => {
    res.json(clinicAdmin.setSchedule(idParam(req), parse(workingHoursSchema, req.body)));
  });

  // Пацієнти
  router.get('/patients', (_req, res) => {
    res.json(patients.findAll());
  });

  router.put('/patients/:id', (req, res) => {
    const id = idParam(req);
    if (!patients.findById(id)) throw new NotFoundError('Пацієнта');
    patients.update(id, parse(profileSchema, req.body));
    res.json(patients.findById(id));
  });

  // Сповіщення, нагадування, журнал дій
  router.get('/notifications', (_req, res) => {
    res.json(notifications.findRecent(200));
  });

  /** Запустити розсилку нагадувань вручну, не чекаючи планувальника. */
  router.post('/reminders/run', async (_req, res) => {
    res.json({ sent: await reminders.runOnce() });
  });

  router.get('/audit', (_req, res) => {
    res.json(audit.findRecent(200));
  });

  // Звіти: /api/admin/reports/appointments-count?groupBy=month&from=...&to=...&format=csv
  router.get('/reports/:type', (req, res) => {
    const q = parse(reportQuerySchema, req.query);
    const result = reports.create(String(req.params.type), q.groupBy).generate({ from: q.from, to: q.to });
    if (q.format === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${result.type}_${result.params.from}_${result.params.to}.csv"`);
      res.send(toCsv(result));
      return;
    }
    res.json(result);
  });

  return router;
}
