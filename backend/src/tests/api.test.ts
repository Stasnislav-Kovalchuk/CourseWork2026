import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { Server } from 'node:http';
import { createApp } from '../app';
import { AuthService } from '../services/AuthService';
import { freshContainer, nextWeekday, seedBasic } from './helpers';

describe('REST API', () => {
  let server: Server;
  let base: string;
  let doctorId: number;

  const call = async (method: string, path: string, body?: unknown, token?: string) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  const login = async (email: string, password: string) =>
    (await call('POST', '/api/auth/login', { email, password })).body.token as string;

  before(async () => {
    const c = freshContainer();
    doctorId = (await seedBasic(c)).doctor.id;
    c.repositories.users.create({
      email: 'admin@test.ua',
      passwordHash: AuthService.hashPassword('admin123'),
      role: 'ADMIN',
      fullName: 'Адміністратор',
      phone: null,
    });
    server = createApp(c).listen(0);
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(() => server.close());

  it('каталог доступний без входу', async () => {
    const res = await call('GET', '/api/doctors');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
  });

  it('реєстрація перевіряє дані', async () => {
    const res = await call('POST', '/api/auth/register', { email: 'не-email', password: '1' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION');
  });

  it('дата народження не може бути в майбутньому чи неіснуючою', async () => {
    const valid = { email: 'new@test.ua', password: 'secret1', fullName: 'Новий Пацієнт', phone: '+380501112233' };
    for (const birthDate of ['2999-01-01', '2001-02-30', '1899-12-31']) {
      const res = await call('POST', '/api/auth/register', { ...valid, birthDate });
      assert.equal(res.status, 400, birthDate);
    }
    const p1 = await login('p1@test.ua', 'secret1');
    assert.equal((await call('PUT', '/api/me/profile', { birthDate: '2999-01-01' }, p1)).status, 400);
    assert.equal((await call('PUT', '/api/me/profile', { birthDate: '2001-02-28' }, p1)).status, 200);
  });

  it('вхід з неправильним паролем повертає 401', async () => {
    const res = await call('POST', '/api/auth/login', { email: 'p1@test.ua', password: 'wrong' });
    assert.equal(res.status, 401);
  });

  it('пацієнт записується, бачить свій запис, а інший пацієнт — ні', async () => {
    const p1 = await login('p1@test.ua', 'secret1');
    const p2 = await login('p2@test.ua', 'secret1');
    const created = await call('POST', '/api/appointments', { doctorId, startsAt: `${nextWeekday()}T12:00` }, p1);
    assert.equal(created.status, 201);
    assert.equal((await call('GET', `/api/appointments/${created.body.id}`, undefined, p1)).status, 200);
    assert.equal((await call('GET', `/api/appointments/${created.body.id}`, undefined, p2)).status, 403);
    assert.equal((await call('GET', '/api/appointments', undefined, p2)).body.length, 0);
  });

  it('адмінка закрита для пацієнта і без токена', async () => {
    const p1 = await login('p1@test.ua', 'secret1');
    assert.equal((await call('GET', '/api/admin/stats', undefined, p1)).status, 403);
    assert.equal((await call('GET', '/api/admin/stats')).status, 401);
    const admin = await login('admin@test.ua', 'admin123');
    const stats = await call('GET', '/api/admin/stats', undefined, admin);
    assert.equal(stats.status, 200);
    assert.equal(stats.body.patients, 2);
  });

  it('лікар бачить історію лише своїх пацієнтів', async () => {
    const doctor = await login('doctor@test.ua', 'doctor123');
    const own = await call('GET', '/api/me/doctor/patients/1/history', undefined, doctor);
    assert.equal(own.status, 200);
    const stranger = await call('GET', '/api/me/doctor/patients/2/history', undefined, doctor);
    assert.equal(stranger.status, 403);
  });
});
