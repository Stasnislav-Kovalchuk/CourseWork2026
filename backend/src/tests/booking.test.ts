import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { Container } from '../container';
import { DomainError, ForbiddenError } from '../shared/errors';
import { addDays } from '../shared/time';
import { freshContainer, nextWeekday, seedBasic } from './helpers';

describe('Facade + Chain of Responsibility: запис на прийом', () => {
  let c: Container;
  let data: Awaited<ReturnType<typeof seedBasic>>;
  let day: string;

  beforeEach(async () => {
    c = freshContainer();
    data = await seedBasic(c);
    day = nextWeekday();
  });

  const bookAs = (user: { id: number; patientId?: number }, startsAt: string, doctorId = data.doctor.id) =>
    c.services.booking.book({ patientId: user.patientId!, doctorId, startsAt }, { userId: user.id, role: 'PATIENT' });

  it('робочий день 09:00–17:00 з прийомом 30 хв дає 16 слотів', () => {
    const slots = c.services.booking.getAvailableSlots(data.doctor.id, day);
    assert.equal(slots.length, 16);
    assert.ok(slots.every((s) => s.available));
  });

  it('після запису слот стає зайнятим, а другий пацієнт його не отримає', async () => {
    await bookAs(data.p1, `${day}T09:00`);
    assert.equal(c.services.booking.getAvailableSlots(data.doctor.id, day)[0].available, false);
    await assert.rejects(bookAs(data.p2, `${day}T09:00`), /уже зайнятий/);
  });

  it('ланцюжок відхиляє час поза сіткою, поза графіком, у минулому і задалеко', async () => {
    await assert.rejects(bookAs(data.p1, `${day}T09:15`), /сітці/);
    await assert.rejects(bookAs(data.p1, `${day}T17:00`), /поза робочими годинами/);
    await assert.rejects(bookAs(data.p1, '2020-01-01T09:00'), /минув/);
    await assert.rejects(bookAs(data.p1, `${addDays(day, 90)}T09:00`), /наперед/);
  });

  it('не можна двічі за день записатися до одного лікаря', async () => {
    await bookAs(data.p1, `${day}T09:00`);
    await assert.rejects(bookAs(data.p1, `${day}T11:00`), DomainError);
  });

  it('пацієнт не може скасувати чужий запис, а лікар — підтвердити чужий', async () => {
    const a = await bookAs(data.p1, `${day}T10:00`);
    await assert.rejects(c.services.booking.cancel(a.id, { userId: data.p2.id, role: 'PATIENT' }), ForbiddenError);
    const other = c.services.clinicAdmin.createDoctor({
      fullName: 'Інший Лікар',
      email: 'other@test.ua',
      password: 'doctor123',
      specializationId: data.spec.id,
    });
    await assert.rejects(c.services.booking.changeStatus(a.id, 'confirm', { userId: other.userId, role: 'DOCTOR' }), ForbiddenError);
  });

  it('Observer: запис і скасування надсилають пацієнту по одному листу', async () => {
    const a = await bookAs(data.p1, `${day}T10:00`);
    await c.services.booking.cancel(a.id, { userId: data.p1.id, role: 'PATIENT' });
    const subjects = c.repositories.notifications.findByUser(data.p1.id).map((n) => n.subject);
    assert.deepEqual(subjects.sort(), ['Запис на прийом створено', 'Запис скасовано', 'Ласкаво просимо до MedBook'].sort());
  });

  it('деактивованого лікаря немає в каталозі і до нього не записатися', async () => {
    c.services.clinicAdmin.deactivateDoctor(data.doctor.id);
    assert.equal(c.repositories.doctors.findAll().length, 0);
    await assert.rejects(bookAs(data.p1, `${day}T09:00`), /не приймає/);
  });

  it('лікаря з майбутніми записами не можна деактивувати ні окремою дією, ні через редагування', async () => {
    await bookAs(data.p1, `${day}T09:00`);
    const admin = c.services.clinicAdmin;
    assert.throws(() => admin.deactivateDoctor(data.doctor.id), /Майбутніх записів у лікаря: 1/);
    assert.throws(() => admin.updateDoctor(data.doctor.id, { isActive: false }), /Майбутніх записів/);
    assert.equal(c.repositories.doctors.findById(data.doctor.id)!.isActive, true);
  });
});
