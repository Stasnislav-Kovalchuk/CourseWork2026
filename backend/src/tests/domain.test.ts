import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Appointment, type AppointmentProps } from '../domain/appointment/Appointment';
import { AppointmentBuilder } from '../domain/appointment/AppointmentBuilder';
import { DomainError, ValidationError } from '../shared/errors';

const past = (status: AppointmentProps['status']) =>
  new Appointment({
    id: 1,
    patientId: 1,
    doctorId: 1,
    startsAt: '2020-01-01T10:00',
    endsAt: '2020-01-01T10:30',
    status,
    reason: '',
    doctorNotes: '',
    cancelReason: '',
    reminderSent: false,
    createdAt: '2019-12-31T10:00',
    updatedAt: '2019-12-31T10:00',
  });

describe('Builder: AppointmentBuilder', () => {
  it('створює запис зі статусом SCHEDULED і рахує час завершення', () => {
    const a = new AppointmentBuilder().forPatient(1).withDoctor(2).at('2030-05-10T09:40').lasting(30).withReason('  огляд ').build();
    assert.equal(a.status, 'SCHEDULED');
    assert.equal(a.endsAt, '2030-05-10T10:10');
    assert.equal(a.reason, 'огляд');
    assert.equal(a.id, null);
  });

  it('не дозволяє створити запис без пацієнта або з неправильним часом', () => {
    assert.throws(() => new AppointmentBuilder().withDoctor(1).at('2030-01-01T10:00').build(), ValidationError);
    assert.throws(() => new AppointmentBuilder().forPatient(1).withDoctor(1).at('завтра').build(), ValidationError);
  });
});

describe('State: переходи статусів запису', () => {
  it('SCHEDULED → CONFIRMED → COMPLETED', () => {
    const a = past('SCHEDULED');
    a.confirm();
    assert.equal(a.status, 'CONFIRMED');
    a.complete();
    assert.equal(a.status, 'COMPLETED');
    assert.equal(a.isActive(), false);
  });

  it('завершений запис не можна скасувати чи підтвердити', () => {
    const a = past('COMPLETED');
    assert.throws(() => a.cancel('x'), DomainError);
    assert.throws(() => a.confirm(), DomainError);
  });

  it('не можна скасувати прийом, який уже минув', () => {
    assert.throws(() => past('CONFIRMED').cancel('x'), /уже розпочався або минув/);
  });

  it('не можна завершити прийом, який ще не почався', () => {
    const future = new AppointmentBuilder().forPatient(1).withDoctor(1).at('2099-01-01T10:00').build();
    future.confirm();
    assert.throws(() => future.complete(), /ще не розпочався/);
    future.cancel('передумав');
    assert.equal(future.status, 'CANCELLED');
    assert.equal(future.cancelReason, 'передумав');
  });
});
